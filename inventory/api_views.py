from django.db.models import Count, F
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import generics
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)
from .serializers import (
    CategorySerializer,
    DepartmentSerializer,
    DashboardCategorySerializer,
    DashboardItemSerializer,
    DashboardMovementSerializer,
    DashboardSupplierSerializer,
    GeneratedReportSerializer,
    ItemCreateSerializer,
    PurchaseOrderRequestCreateSerializer,
    ReportGenerationSerializer,
    StockMovementSerializer,
    SupplierSerializer,
)
from .reporting import build_report_data


class InventoryListAPIView(generics.ListAPIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]


class CategoryListAPIView(InventoryListAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class DepartmentListAPIView(generics.ListCreateAPIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer


class SupplierListAPIView(InventoryListAPIView):
    queryset = Supplier.objects.all()
    serializer_class = SupplierSerializer


class StockMovementListAPIView(InventoryListAPIView):
    queryset = StockMovement.objects.select_related(
        "item",
        "supplier",
        "department",
    )
    serializer_class = StockMovementSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement = serializer.save()
        return Response(
            self.get_serializer(movement).data,
            status=status.HTTP_201_CREATED,
        )


@api_view(["GET"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def api_root(request):
    endpoints = {
        "dashboard": "api_dashboard",
        "items": "api_create_item",
        "categories": "api_categories",
        "departments": "api_departments",
        "suppliers": "api_suppliers",
        "stock_movements": "api_stock_movements",
        "order_requests": "api_create_order_request",
        "reports": "api_reports",
    }
    return Response({
        name: request.build_absolute_uri(reverse(url_name))
        for name, url_name in endpoints.items()
    })


@api_view(["GET", "POST", "DELETE"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def create_item(request):
    if request.method == "GET":
        items = Item.objects.select_related("category").order_by("name")
        return Response(DashboardItemSerializer(items, many=True).data)

    if request.method == "DELETE":
        item_id = request.query_params.get("id")
        item = Item.objects.filter(id=item_id).first()
        if item is None:
            return Response({"detail": "Item not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            item.delete()
        except Exception:
            return Response(
                {"detail": "This item cannot be deleted because it has related records."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = ItemCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    item = serializer.save()
    return Response(
        DashboardItemSerializer(item).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "POST"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def create_purchase_order_request(request):
    if request.method == "GET":
        order_requests = PurchaseOrderRequest.objects.filter(
            requested_by=request.user
        ).select_related("supplier")
        return Response(
            PurchaseOrderRequestCreateSerializer(order_requests, many=True).data
        )

    serializer = PurchaseOrderRequestCreateSerializer(
        data=request.data,
        context={"request": request},
    )
    serializer.is_valid(raise_exception=True)
    order_request = serializer.save()
    return Response(
        PurchaseOrderRequestCreateSerializer(order_request).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "POST"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def generated_reports(request):
    if request.method == "GET":
        reports = GeneratedReport.objects.filter(created_by=request.user)
        return Response(GeneratedReportSerializer(reports[:100], many=True).data)

    serializer = ReportGenerationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    report_type = serializer.validated_data["report_type"]
    title = serializer.validated_data.get("title", "").strip()
    if not title:
        title = (
            f"{GeneratedReport.ReportType(report_type).label} report — "
            f"{timezone.localdate().isoformat()}"
        )
    report = GeneratedReport.objects.create(
        title=title,
        report_type=report_type,
        start_date=serializer.validated_data.get("start_date"),
        end_date=serializer.validated_data.get("end_date"),
        data=build_report_data(
            report_type,
            serializer.validated_data.get("start_date"),
            serializer.validated_data.get("end_date"),
        ),
        created_by=request.user,
    )
    return Response(
        GeneratedReportSerializer(report).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def review_purchase_order_request(request, order_id):
    if not request.user.is_staff:
        return Response(
            {"detail": "Only staff members can review purchase requests."},
            status=status.HTTP_403_FORBIDDEN,
        )

    order_request = PurchaseOrderRequest.objects.filter(id=order_id).first()
    if order_request is None:
        return Response({"detail": "Order request not found."}, status=status.HTTP_404_NOT_FOUND)

    status_by_action = {
        "review": PurchaseOrderRequest.Status.REVIEWED,
        "approve": PurchaseOrderRequest.Status.APPROVED,
        "reject": PurchaseOrderRequest.Status.REJECTED,
    }
    action = request.data.get("action")
    if action not in status_by_action:
        return Response({"detail": "Invalid review action."}, status=status.HTTP_400_BAD_REQUEST)

    order_request.status = status_by_action[action]
    order_request.save(update_fields=["status", "updated_at"])
    return Response(PurchaseOrderRequestCreateSerializer(order_request).data)


@ensure_csrf_cookie
@api_view(["GET"])
@authentication_classes([SessionAuthentication])
@permission_classes([IsAuthenticated])
def dashboard_data(request):
    items = Item.objects.select_related("category").order_by("name")
    categories = Category.objects.annotate(item_count=Count("items", distinct=True))
    low_stock_items = items.filter(quantity__lte=F("reorder_level"))
    suppliers = Supplier.objects.order_by("-id")
    movements = StockMovement.objects.select_related(
        "item",
        "supplier",
        "department",
    )[:6]

    return Response({
        "user": {
            "username": request.user.get_username(),
            "full_name": request.user.get_full_name(),
            "is_staff": request.user.is_staff,
        },
        "summary": {
            "total_items": items.count(),
            "low_stock_count": low_stock_items.count(),
            "total_categories": categories.count(),
            "total_suppliers": suppliers.count(),
            "total_departments": Department.objects.count(),
        },
        "items": DashboardItemSerializer(items[:100], many=True).data,
        "categories": DashboardCategorySerializer(categories, many=True).data,
        "suppliers": DashboardSupplierSerializer(suppliers, many=True).data,
        "departments": DepartmentSerializer(Department.objects.all(), many=True).data,
        "recent_movements": DashboardMovementSerializer(movements, many=True).data,
        "my_order_requests": PurchaseOrderRequestCreateSerializer(
            PurchaseOrderRequest.objects.filter(
                requested_by=request.user
            ).select_related("supplier")[:5],
            many=True,
        ).data,
        "all_order_requests": PurchaseOrderRequestCreateSerializer(
            PurchaseOrderRequest.objects.all().select_related("supplier")[:20],
            many=True,
        ).data if request.user.is_staff else [],
    })
