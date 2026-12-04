from django import forms

from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)


class CategoryForm(forms.ModelForm):
    class Meta:
        model = Category
        fields = ("name", "description")


class DepartmentForm(forms.ModelForm):
    class Meta:
        model = Department
        fields = ("name", "contact_person", "phone")


class SupplierForm(forms.ModelForm):
    class Meta:
        model = Supplier
        fields = ("name", "phone", "email", "address")


class ItemForm(forms.ModelForm):
    class Meta:
        model = Item
        fields = (
            "name",
            "code",
            "category",
            "supplier",
            "quantity",
            "reorder_level",
            "description",
        )


class PurchaseOrderRequestForm(forms.ModelForm):
    class Meta:
        model = PurchaseOrderRequest
        fields = ("item_name", "supplier", "quantity", "notes")
        widgets = {
            "item_name": forms.TextInput(attrs={"placeholder": "Enter the item to order"}),
            "quantity": forms.NumberInput(attrs={"min": 1}),
            "notes": forms.Textarea(attrs={"rows": 4}),
        }


class StockMovementForm(forms.ModelForm):
    quantity = forms.IntegerField(
        min_value=1,
        widget=forms.NumberInput(attrs={"min": 1}),
    )

    class Meta:
        model = StockMovement
        fields = (
            "item",
            "quantity",
            "date",
            "supplier",
            "department",
            "reference",
            "recipient",
            "notes",
        )
        widgets = {
            "date": forms.DateInput(attrs={"type": "date"}),
            "notes": forms.Textarea(attrs={"rows": 4}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["date"].required = True
        self.fields["item"].label_from_instance = (
            lambda item: f"{item.name} ({item.quantity} available)"
        )


class StockInForm(forms.Form):
    item_name = forms.CharField(
        label="Item name",
        max_length=150,
        widget=forms.TextInput(attrs={"placeholder": "Enter an item name"}),
    )
    quantity = forms.IntegerField(
        min_value=1,
        widget=forms.NumberInput(attrs={"min": 1}),
    )
    date = forms.DateField(
        widget=forms.DateInput(attrs={"type": "date"}),
    )
    supplier = forms.ModelChoiceField(
        queryset=Supplier.objects.all(),
        required=False,
        empty_label="Select supplier",
    )
    reference = forms.CharField(max_length=100, required=False)
    notes = forms.CharField(
        required=False,
        widget=forms.Textarea(attrs={"rows": 4}),
    )


class ReportGenerationForm(forms.Form):
    report_type = forms.ChoiceField(
        choices=GeneratedReport.ReportType.choices,
        label="Report",
    )
    start_date = forms.DateField(
        required=False,
        widget=forms.DateInput(attrs={"type": "date"}),
        label="From",
    )
    end_date = forms.DateField(
        required=False,
        widget=forms.DateInput(attrs={"type": "date"}),
        label="To",
    )

    def clean(self):
        cleaned_data = super().clean()
        start_date = cleaned_data.get("start_date")
        end_date = cleaned_data.get("end_date")
        if start_date and end_date and start_date > end_date:
            raise forms.ValidationError("'From' date must not be after 'To' date.")
        return cleaned_data
