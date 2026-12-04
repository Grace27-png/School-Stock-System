from django.db.models import Sum

from .models import GeneratedReport, Item, StockMovement


def _movement_totals(movements):
    totals = {}
    for row in movements.values("item_id", "movement_type").annotate(
        quantity=Sum("quantity")
    ):
        totals.setdefault(row["item_id"], {})[row["movement_type"]] = (
            row["quantity"] or 0
        )
    return totals


def build_report_data(report_type, start_date=None, end_date=None):
    movements = StockMovement.objects.all()
    if start_date:
        movements = movements.filter(date__gte=start_date)
    if end_date:
        movements = movements.filter(date__lte=end_date)

    if report_type == GeneratedReport.ReportType.STOCK_MOVEMENTS:
        rows = [{
            "item": movement.item.name,
            "category": movement.item.category.name if movement.item.category else "",
            "date": movement.date.isoformat(),
            "movement_type": movement.get_movement_type_display(),
            "quantity": movement.quantity,
            "supplier": movement.supplier.name if movement.supplier else "",
            "department": movement.department.name if movement.department else "",
            "recipient": movement.recipient,
            "reference": movement.reference,
        } for movement in movements.select_related(
            "item",
            "item__category",
            "supplier",
            "department",
        )]
        return {"rows": rows}

    period_totals = _movement_totals(movements)
    later_totals = {}
    if end_date:
        later_totals = _movement_totals(
            StockMovement.objects.filter(date__gt=end_date)
        )

    rows = []
    for item in Item.objects.select_related("category").order_by("name"):
        period = period_totals.get(item.id, {})
        later = later_totals.get(item.id, {})
        stock_in = period.get(StockMovement.MovementType.IN, 0)
        stock_out = period.get(StockMovement.MovementType.OUT, 0)
        closing_stock = (
            item.quantity
            - later.get(StockMovement.MovementType.IN, 0)
            + later.get(StockMovement.MovementType.OUT, 0)
        )
        if (
            report_type == GeneratedReport.ReportType.LOW_STOCK
            and closing_stock > item.reorder_level
        ):
            continue
        rows.append({
            "item": item.name,
            "category": item.category.name if item.category else "",
            "opening_stock": closing_stock - stock_in + stock_out,
            "stock_in": stock_in,
            "stock_out": stock_out,
            "current_stock": closing_stock,
        })
    return {"rows": rows}
