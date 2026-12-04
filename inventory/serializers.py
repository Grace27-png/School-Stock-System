from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import serializers

from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ("id", "name", "description")


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ("id", "name", "contact_person", "phone")


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ("id", "name", "phone", "email", "address")


class StockMovementNewItemSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    code = serializers.CharField(max_length=50, required=False, allow_blank=True)
    category = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        required=False,
        allow_null=True,
    )
    reorder_level = serializers.IntegerField(min_value=0, required=False, default=0)


class StockMovementSerializer(serializers.ModelSerializer):
    item = serializers.PrimaryKeyRelatedField(
        queryset=Item.objects.all(),
        required=False,
        allow_null=True,
    )
    new_item = StockMovementNewItemSerializer(required=False, write_only=True)
    item_name = serializers.CharField(source="item.name", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    movement_label = serializers.CharField(
        source="get_movement_type_display",
        read_only=True,
    )
    quantity = serializers.IntegerField(min_value=1)

    class Meta:
        model = StockMovement
        fields = (
            "id",
            "item",
            "new_item",
            "item_name",
            "supplier_name",
            "department_name",
            "movement_type",
            "movement_label",
            "quantity",
            "date",
            "supplier",
            "department",
            "reference",
            "recipient",
            "notes",
            "created_at",
        )

    def validate(self, attrs):
        movement_type = attrs.get("movement_type")
        item = attrs.get("item")
        new_item = attrs.get("new_item")

        if movement_type == StockMovement.MovementType.OUT:
            if item is None:
                raise serializers.ValidationError({
                    "item": "Select an existing item to issue."
                })
            if new_item:
                raise serializers.ValidationError({
                    "new_item": "New items can only be created when recording stock in."
                })
        elif item is None and not new_item:
            raise serializers.ValidationError({
                "new_item": "Enter the details for the new item being received."
            })
        elif item is not None and new_item:
            raise serializers.ValidationError({
                "new_item": "Choose an existing item or enter a new item, not both."
            })

        return attrs

    def create(self, validated_data):
        quantity = validated_data["quantity"]
        new_item_data = validated_data.pop("new_item", None)

        with transaction.atomic():
            if new_item_data:
                new_item_data["code"] = new_item_data.get("code") or None
                validated_data["item"] = Item.objects.create(
                    **new_item_data,
                    supplier=validated_data.get("supplier"),
                    quantity=0,
                )

            item = validated_data["item"]
            if validated_data["movement_type"] == StockMovement.MovementType.OUT:
                updated_items = Item.objects.filter(
                    pk=item.pk,
                    quantity__gte=quantity,
                ).update(
                    quantity=F("quantity") - quantity,
                    updated_at=timezone.now(),
                )
                if not updated_items:
                    raise serializers.ValidationError({
                        "quantity": "There is not enough stock available for this issue."
                    })
            else:
                Item.objects.filter(pk=item.pk).update(
                    quantity=F("quantity") + quantity,
                    updated_at=timezone.now(),
                )

            return StockMovement.objects.create(**validated_data)


class ItemCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Item
        fields = (
            "id",
            "name",
            "code",
            "category",
            "supplier",
            "quantity",
            "reorder_level",
            "description",
        )
        read_only_fields = ("id",)
        extra_kwargs = {
            "code": {"required": False, "allow_blank": True, "allow_null": True},
            "category": {"required": False, "allow_null": True},
            "supplier": {"required": False, "allow_null": True},
        }

    def validate_code(self, value):
        return value or None


class PurchaseOrderRequestCreateSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(max_length=150)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = PurchaseOrderRequest
        fields = (
            "id",
            "item_name",
            "supplier",
            "supplier_name",
            "quantity",
            "notes",
            "status",
            "status_display",
            "created_at",
        )
        read_only_fields = ("id", "status", "created_at")

    quantity = serializers.IntegerField(min_value=1)

    def create(self, validated_data):
        validated_data["requested_by"] = self.context["request"].user
        return super().create(validated_data)


class GeneratedReportSerializer(serializers.ModelSerializer):
    report_type_display = serializers.CharField(
        source="get_report_type_display",
        read_only=True,
    )

    class Meta:
        model = GeneratedReport
        fields = (
            "id",
            "title",
            "report_type",
            "report_type_display",
            "start_date",
            "end_date",
            "data",
            "created_at",
        )
        read_only_fields = fields


class ReportGenerationSerializer(serializers.Serializer):
    report_type = serializers.ChoiceField(choices=GeneratedReport.ReportType.choices)
    title = serializers.CharField(max_length=150, required=False, allow_blank=True)
    start_date = serializers.DateField(required=False, allow_null=True)
    end_date = serializers.DateField(required=False, allow_null=True)

    def validate(self, attrs):
        start_date = attrs.get("start_date")
        end_date = attrs.get("end_date")
        if start_date and end_date and start_date > end_date:
            raise serializers.ValidationError({
                "end_date": "'To' date must not be before the 'From' date."
            })
        return attrs


class DashboardItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Item
        fields = (
            "id",
            "name",
            "code",
            "category",
            "category_name",
            "quantity",
            "reorder_level",
            "is_low_stock",
        )


class DashboardCategorySerializer(serializers.ModelSerializer):
    item_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ("id", "name", "item_count")


class DashboardSupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ("id", "name", "phone", "email")


class DashboardMovementSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source="item.name", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default="")
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    movement_label = serializers.CharField(source="get_movement_type_display", read_only=True)

    class Meta:
        model = StockMovement
        fields = (
            "id",
            "date",
            "item_name",
            "movement_type",
            "movement_label",
            "quantity",
            "supplier_name",
            "department_name",
            "recipient",
            "reference",
        )
