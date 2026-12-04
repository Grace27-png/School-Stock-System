from django.db import migrations, models
import django.db.models.deletion


def copy_item_names(apps, schema_editor):
    PurchaseOrderRequest = apps.get_model("inventory", "PurchaseOrderRequest")

    for order_request in PurchaseOrderRequest.objects.select_related("item").iterator():
        if order_request.item_id:
            order_request.item_name = order_request.item.name
            order_request.save(update_fields=["item_name"])


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0002_purchaseorderrequest"),
    ]

    operations = [
        migrations.AddField(
            model_name="purchaseorderrequest",
            name="item_name",
            field=models.CharField(blank=True, default="", max_length=150),
            preserve_default=False,
        ),
        migrations.RunPython(copy_item_names, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="purchaseorderrequest",
            name="item",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="purchase_requests",
                to="inventory.item",
            ),
        ),
        migrations.AlterField(
            model_name="purchaseorderrequest",
            name="item_name",
            field=models.CharField(max_length=150),
        ),
    ]
