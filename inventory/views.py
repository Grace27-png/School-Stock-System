from django.contrib import messages
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.db.models import Count, F, Q, Sum
from django.db.models.deletion import ProtectedError
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone

from .forms import (
    CategoryForm,
    DepartmentForm,
    ItemForm,
    PurchaseOrderRequestForm,
    ReportGenerationForm,
    StockInForm,
    StockMovementForm,
    SupplierForm,
)
from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)
from .reporting import build_report_data


def register(request):
    if request.user.is_authenticated:
        return redirect('dashboard')

    form = UserCreationForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Account created. You can now sign in.')
        return redirect('login')

    return render(request, 'register.html', {'form': form})


@login_required
def dashboard(request):
    categories = Category.objects.annotate(
        item_count=Count('items', distinct=True)
    )
    return render(request, 'dashboard.html', {
        'total_items': Item.objects.count(),
        'total_categories': categories.count(),
        'low_stock_count': Item.objects.filter(
            quantity__lte=F('reorder_level')
        ).count(),
        'total_departments': Department.objects.count(),
        'categories': categories,
        'total_suppliers': Supplier.objects.count(),
        'recent_suppliers': Supplier.objects.order_by('-id')[:5],
    })


@login_required
def add_item(request):
    form = ItemForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Item saved successfully.')
        return redirect('view_items')

    return render(request, 'add_item.html', {
        'form': form,
    })


@login_required
def view_items(request):
    return render(request, 'view_items.html', {
        'items': Item.objects.select_related('category', 'supplier'),
    })


@login_required
def item_detail(request, item_id):
    item = get_object_or_404(Item.objects.select_related('category', 'supplier'), id=item_id)
    return render(request, 'item_detail.html', {'item': item})


@login_required
def delete_item(request, item_id):
    item = get_object_or_404(Item, id=item_id)
    if request.method == 'POST':
        try:
            item.delete()
        except ProtectedError:
            messages.error(request, 'This item cannot be deleted because it has stock or purchase records.')
        else:
            messages.success(request, f'{item.name} was deleted successfully.')
        return redirect('view_items')
    return render(request, 'delete_item.html', {'item': item})


@login_required
def stock_in(request):
    form = StockInForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        with transaction.atomic():
            item = Item.objects.create(
                name=form.cleaned_data['item_name'],
                quantity=form.cleaned_data['quantity'],
                supplier=form.cleaned_data['supplier'],
            )
            movement = StockMovement.objects.create(
                item=item,
                movement_type=StockMovement.MovementType.IN,
                quantity=form.cleaned_data['quantity'],
                date=form.cleaned_data['date'],
                supplier=form.cleaned_data['supplier'],
                reference=form.cleaned_data['reference'],
                notes=form.cleaned_data['notes'],
            )
        messages.success(request, f'{movement.quantity} {item.name} recorded as received.')
        return redirect('stock_in')

    movements = StockMovement.objects.filter(
        movement_type=StockMovement.MovementType.IN
    ).select_related('item', 'supplier')
    return render(request, 'stock_in.html', {
        'form': form,
        'movements': movements,
    })


@login_required
def stock_out(request):
    form = StockMovementForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        movement = form.save(commit=False)
        movement.movement_type = StockMovement.MovementType.OUT
        with transaction.atomic():
            updated_items = Item.objects.filter(
                pk=movement.item_id,
                quantity__gte=movement.quantity,
            ).update(
                quantity=F('quantity') - movement.quantity,
                updated_at=timezone.now(),
            )
            if not updated_items:
                form.add_error('quantity', 'There is not enough stock available for this issue.')
            else:
                movement.save()

        if form.errors:
            return render(request, 'stock_out.html', {
                'form': form,
                'movements': StockMovement.objects.filter(
                    movement_type=StockMovement.MovementType.OUT
                ).select_related('item', 'department'),
            })

        messages.success(request, f'{movement.quantity} {movement.item.name} recorded as issued.')
        return redirect('stock_out')

    movements = StockMovement.objects.filter(
        movement_type=StockMovement.MovementType.OUT
    ).select_related('item', 'department')
    return render(request, 'stock_out.html', {
        'form': form,
        'movements': movements,
    })


@login_required
def categories(request):
    form = CategoryForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Category added successfully.')
        return redirect('categories')

    category_list = Category.objects.annotate(item_count=Count('items', distinct=True))
    return render(request, 'categories.html', {
        'categories': category_list,
        'form': form,
    })


@login_required
def suppliers(request):
    form = SupplierForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Supplier added successfully.')
        return redirect('suppliers')

    return render(request, 'suppliers.html', {
        'suppliers': Supplier.objects.all(),
        'form': form,
    })


@login_required
def departments(request):
    form = DepartmentForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Department added successfully.')
        return redirect('departments')

    department_list = Department.objects.annotate(
        items_issued=Sum(
            'stock_movements__quantity',
            filter=Q(stock_movements__movement_type=StockMovement.MovementType.OUT),
        )
    )
    return render(request, 'departments.html', {
        'departments': department_list,
        'form': form,
    })


@login_required
def reports(request):
    form = ReportGenerationForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        report_type = form.cleaned_data['report_type']
        report = GeneratedReport.objects.create(
            title=(
                f"{GeneratedReport.ReportType(report_type).label} report — "
                f"{timezone.localdate().isoformat()}"
            ),
            report_type=report_type,
            start_date=form.cleaned_data['start_date'],
            end_date=form.cleaned_data['end_date'],
            data=build_report_data(
                report_type,
                form.cleaned_data['start_date'],
                form.cleaned_data['end_date'],
            ),
            created_by=request.user,
        )
        messages.success(request, 'Report generated and saved.')
        return redirect(f"{reverse('reports')}?report={report.pk}")

    saved_reports = GeneratedReport.objects.filter(created_by=request.user)
    selected_report = None
    report_id = request.GET.get('report')
    if report_id and report_id.isdecimal():
        selected_report = saved_reports.filter(pk=report_id).first()

    return render(request, 'reports.html', {
        'form': form,
        'saved_reports': saved_reports[:100],
        'selected_report': selected_report,
    })


@login_required
def order_requests(request):
    form = PurchaseOrderRequestForm(request.POST or None)

    if request.method == 'POST' and 'order_id' in request.POST:
        if not request.user.is_staff:
            messages.error(request, 'Only staff members can review purchase requests.')
            return redirect('order_requests')

        order_request = get_object_or_404(PurchaseOrderRequest, id=request.POST.get('order_id'))
        action = request.POST.get('action')
        status_by_action = {
            'review': PurchaseOrderRequest.Status.REVIEWED,
            'approve': PurchaseOrderRequest.Status.APPROVED,
            'reject': PurchaseOrderRequest.Status.REJECTED,
        }
        if action not in status_by_action:
            messages.error(request, 'Invalid review action.')
        else:
            order_request.status = status_by_action[action]
            order_request.save(update_fields=['status', 'updated_at'])
            messages.success(request, f'The request for {order_request.item_name} was marked {order_request.get_status_display().lower()}.')
        return redirect('order_requests')

    if request.method == 'POST' and form.is_valid():
        order_request = form.save(commit=False)
        order_request.requested_by = request.user
        order_request.save()
        messages.success(request, 'Your order request was submitted for review.')
        return redirect('order_requests')

    visible_requests = (
        PurchaseOrderRequest.objects.all()
        if request.user.is_staff
        else PurchaseOrderRequest.objects.filter(requested_by=request.user)
    )
    return render(request, 'order_requests.html', {
        'form': form,
        'order_requests': visible_requests.select_related('supplier', 'requested_by'),
    })
