from django.contrib import admin
from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "description")
    search_fields = ("name",)


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "email")
    search_fields = ("name", "phone", "email")


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("name", "contact_person", "phone")
    search_fields = ("name", "contact_person")


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "category", "quantity", "reorder_level", "is_low_stock")
    list_filter = ("category",)
    search_fields = ("name", "code", "description")
    list_select_related = ("category", "supplier")


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("date", "movement_type", "item", "quantity", "supplier", "department")
    list_filter = ("movement_type", "date")
    search_fields = ("item__name", "reference", "recipient")
    date_hierarchy = "date"
    list_select_related = ("item", "supplier", "department")


@admin.register(GeneratedReport)
class GeneratedReportAdmin(admin.ModelAdmin):
    list_display = ("title", "report_type", "created_by", "created_at")
    list_filter = ("report_type", "created_at")
    search_fields = ("title", "created_by__username")
    readonly_fields = ("created_at", "data")
    list_select_related = ("created_by",)


@admin.register(PurchaseOrderRequest)
class PurchaseOrderRequestAdmin(admin.ModelAdmin):
    list_display = ("created_at", "item_name", "quantity", "supplier", "requested_by", "status")
    list_filter = ("status", "created_at", "supplier")
    search_fields = ("item_name", "supplier__name", "requested_by__username", "notes")
    list_select_related = ("supplier", "requested_by")
    readonly_fields = ("requested_by", "created_at", "updated_at")
