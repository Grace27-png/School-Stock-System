from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

from .models import (
    Category,
    Department,
    GeneratedReport,
    Item,
    PurchaseOrderRequest,
    StockMovement,
    Supplier,
)


class DashboardApiTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="dashboard-user",
            password="test-password-123",
        )

    def test_dashboard_requires_login(self):
        response = self.client.get(reverse("api_dashboard"))

        self.assertEqual(response.status_code, 403)

    def test_dashboard_returns_database_inventory(self):
        self.client.force_authenticate(user=self.user)
        category = Category.objects.create(name="Stationery")
        supplier = Supplier.objects.create(name="School Supplies Ltd", phone="0712345678")
        department = Department.objects.create(name="Science")
        item = Item.objects.create(
            name="Exercise books",
            code="BOOK-1",
            category=category,
            supplier=supplier,
            quantity=2,
            reorder_level=5,
        )
        StockMovement.objects.create(
            item=item,
            movement_type=StockMovement.MovementType.IN,
            quantity=10,
        )

        response = self.client.get(reverse("api_dashboard"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["summary"], {
            "total_items": 1,
            "low_stock_count": 1,
            "total_categories": 1,
            "total_suppliers": 1,
            "total_departments": 1,
        })
        self.assertEqual(response.data["user"]["username"], self.user.username)
        self.assertEqual(response.data["items"][0]["category_name"], "Stationery")
        self.assertEqual(response.data["items"][0]["is_low_stock"], True)
        self.assertEqual(response.data["categories"][0]["item_count"], 1)
        self.assertEqual(response.data["suppliers"][0]["name"], "School Supplies Ltd")
        self.assertEqual(response.data["recent_movements"][0]["item_name"], "Exercise books")

    def test_authenticated_user_can_create_item(self):
        self.client.force_authenticate(user=self.user)
        category = Category.objects.create(name="Stationery")
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("api_create_item"),
            {
                "name": "Exercise books",
                "code": "",
                "category": category.id,
                "supplier": supplier.id,
                "quantity": 20,
                "reorder_level": 5,
                "description": "A4 ruled notebooks",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(Item.objects.filter(
            name="Exercise books",
            category=category,
            supplier=supplier,
            code__isnull=True,
        ).exists())

    def test_items_api_fetches_records_from_database(self):
        self.client.force_authenticate(user=self.user)
        category = Category.objects.create(name="Stationery")
        Item.objects.create(
            name="Exercise books",
            code="BOOK-1",
            category=category,
            quantity=20,
            reorder_level=5,
        )

        response = self.client.get(reverse("api_create_item"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [{
            "id": Item.objects.get().id,
            "name": "Exercise books",
            "code": "BOOK-1",
            "category": category.id,
            "category_name": "Stationery",
            "quantity": 20,
            "reorder_level": 5,
            "is_low_stock": False,
        }])

    def test_inventory_api_alias_fetches_records_from_database(self):
        self.client.force_authenticate(user=self.user)
        Item.objects.create(name="Exercise books", quantity=20, reorder_level=5)

        response = self.client.get(reverse("api_inventory"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data[0]["name"], "Exercise books")

    def test_api_root_lists_browsable_inventory_endpoints(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.get(reverse("api_root"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            set(response.data),
            {
                "dashboard",
                "items",
                "categories",
                "departments",
                "suppliers",
                "stock_movements",
                "order_requests",
                "reports",
            },
        )
        self.assertEqual(
            response.data["categories"],
            f"http://testserver{reverse('api_categories')}",
        )

    def test_inventory_list_endpoints_display_database_records(self):
        self.client.force_authenticate(user=self.user)
        category = Category.objects.create(
            name="Stationery",
            description="Classroom supplies",
        )
        department = Department.objects.create(name="Science")
        supplier = Supplier.objects.create(name="School Supplies Ltd")
        item = Item.objects.create(name="Exercise books", category=category)
        StockMovement.objects.create(
            item=item,
            movement_type=StockMovement.MovementType.IN,
            quantity=10,
            supplier=supplier,
            department=department,
        )

        cases = (
            ("api_categories", "Stationery"),
            ("api_departments", "Science"),
            ("api_suppliers", "School Supplies Ltd"),
            ("api_stock_movements", "Exercise books"),
        )
        for route_name, expected_value in cases:
            with self.subTest(endpoint=route_name):
                response = self.client.get(reverse(route_name))
                self.assertEqual(response.status_code, 200)
                self.assertIn(expected_value, str(response.data))

    def test_authenticated_user_can_create_department(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            reverse("api_departments"),
            {
                "name": "Science",
                "contact_person": "Jordan Lee",
                "phone": "0712345678",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["name"], "Science")
        self.assertEqual(response.data["contact_person"], "Jordan Lee")
        self.assertTrue(Department.objects.filter(name="Science").exists())

    def test_api_stock_in_updates_quantity_and_records_movement(self):
        self.client.force_authenticate(user=self.user)
        item = Item.objects.create(name="Exercise books", quantity=8)
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("api_stock_movements"),
            {
                "item": item.id,
                "movement_type": StockMovement.MovementType.IN,
                "quantity": 5,
                "date": "2026-12-03",
                "supplier": supplier.id,
                "reference": "INV-API-1",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        item.refresh_from_db()
        self.assertEqual(item.quantity, 13)
        self.assertEqual(StockMovement.objects.get().reference, "INV-API-1")

    def test_api_stock_in_creates_new_inventory_item(self):
        self.client.force_authenticate(user=self.user)
        category = Category.objects.create(name="Stationery")
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("api_stock_movements"),
            {
                "movement_type": StockMovement.MovementType.IN,
                "quantity": 12,
                "date": "2026-12-03",
                "supplier": supplier.id,
                "reference": "INV-NEW-1",
                "new_item": {
                    "name": "Drawing books",
                    "code": "DRAW-1",
                    "category": category.id,
                    "reorder_level": 3,
                },
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        item = Item.objects.get(code="DRAW-1")
        self.assertEqual(item.quantity, 12)
        self.assertEqual(item.category, category)
        self.assertEqual(item.supplier, supplier)
        movement = StockMovement.objects.get()
        self.assertEqual(movement.item, item)
        self.assertEqual(movement.movement_type, StockMovement.MovementType.IN)
        self.assertEqual(movement.quantity, 12)

    def test_api_stock_out_rejects_insufficient_quantity_without_movement(self):
        self.client.force_authenticate(user=self.user)
        item = Item.objects.create(name="Exercise books", quantity=8)

        response = self.client.post(
            reverse("api_stock_movements"),
            {
                "item": item.id,
                "movement_type": StockMovement.MovementType.OUT,
                "quantity": 9,
                "date": "2026-12-03",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        item.refresh_from_db()
        self.assertEqual(item.quantity, 8)
        self.assertFalse(StockMovement.objects.exists())

    def test_api_root_supports_browsable_html(self):
        self.client.force_authenticate(user=self.user)

        response = self.client.get(
            reverse("api_root"),
            HTTP_ACCEPT="text/html",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.accepted_renderer.format, "api")
        self.assertTrue(response["Content-Type"].startswith("text/html"))

    def test_authenticated_user_can_submit_pending_purchase_request(self):
        self.client.force_authenticate(user=self.user)
        item = Item.objects.create(name="Exercise books")
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("api_create_order_request"),
            {
                "item_name": "Exercise books",
                "supplier": supplier.id,
                "quantity": 25,
                "notes": "Needed for next term",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        order_request = PurchaseOrderRequest.objects.get()
        self.assertEqual(order_request.requested_by, self.user)
        self.assertEqual(order_request.status, PurchaseOrderRequest.Status.PENDING)
        self.assertEqual(order_request.item_name, "Exercise books")
        self.assertEqual(order_request.item, None)
        self.assertEqual(response.data["item_name"], "Exercise books")
        self.assertEqual(response.data["supplier_name"], supplier.name)

        list_response = self.client.get(reverse("api_create_order_request"))
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(list_response.data[0]["id"], order_request.id)

        dashboard_response = self.client.get(reverse("api_dashboard"))
        self.assertEqual(dashboard_response.status_code, 200)
        self.assertEqual(
            dashboard_response.data["my_order_requests"][0]["id"],
            order_request.id,
        )

    def test_purchase_request_rejects_zero_quantity(self):
        self.client.force_authenticate(user=self.user)
        item = Item.objects.create(name="Exercise books")
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("api_create_order_request"),
            {
                "item_name": "Exercise books",
                "supplier": supplier.id,
                "quantity": 0,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(PurchaseOrderRequest.objects.exists())

    def test_backend_dashboard_displays_database_categories(self):
        self.client.force_login(self.user)
        category = Category.objects.create(name="Stationery")
        Item.objects.create(name="Exercise books", category=category, quantity=12)

        response = self.client.get(reverse("dashboard"))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Stationery")
        self.assertContains(response, "1")
        self.assertEqual(response.context["total_categories"], 1)
        self.assertEqual(response.context["total_items"], 1)
        self.assertEqual(response.context["categories"][0].item_count, 1)

    def test_backend_order_request_page_requires_login(self):
        response = self.client.get(reverse("order_requests"))

        self.assertEqual(response.status_code, 302)
        self.assertIn(reverse("login"), response.url)

    def test_backend_user_can_submit_order_request(self):
        self.client.force_login(self.user)
        supplier = Supplier.objects.create(name="School Supplies Ltd")

        response = self.client.post(
            reverse("order_requests"),
            {
                "item_name": "Replacement projector",
                "supplier": supplier.id,
                "quantity": 2,
                "notes": "For the science room",
            },
        )

        self.assertRedirects(response, reverse("order_requests"))
        order_request = PurchaseOrderRequest.objects.get()
        self.assertEqual(order_request.item_name, "Replacement projector")
        self.assertIsNone(order_request.item)
        self.assertEqual(order_request.supplier, supplier)
        self.assertEqual(order_request.requested_by, self.user)
        self.assertEqual(order_request.status, PurchaseOrderRequest.Status.PENDING)

        page = self.client.get(reverse("order_requests"))
        self.assertContains(page, "Replacement projector")
        self.assertContains(page, "Pending review")


class StockMovementPageTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(
            username="stock-user",
            password="test-password",
        )
        self.client.force_login(user)
        self.item = Item.objects.create(name="Exercise books", quantity=10)

    def test_stock_in_updates_quantity_and_keeps_received_record(self):
        supplier = Supplier.objects.create(name="School Supplies Ltd")
        response = self.client.post(
            reverse("stock_in"),
            {
                "item_name": "New exercise books",
                "quantity": 5,
                "date": "2026-12-03",
                "supplier": supplier.id,
                "reference": "INV-123",
                "notes": "Term supplies",
            },
        )

        self.assertRedirects(response, reverse("stock_in"))
        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, 10)
        received_item = Item.objects.get(name="New exercise books")
        self.assertEqual(received_item.quantity, 5)
        movement = StockMovement.objects.get()
        self.assertEqual(movement.item, received_item)
        self.assertEqual(movement.movement_type, StockMovement.MovementType.IN)
        self.assertEqual(movement.quantity, 5)
        self.assertEqual(movement.reference, "INV-123")
        self.assertEqual(movement.supplier, supplier)

        history = self.client.get(reverse("stock_in"))
        self.assertContains(history, "Received stock history")
        self.assertContains(history, "New exercise books")
        self.assertContains(history, "INV-123")
        self.assertContains(history, "Term supplies")

    def test_stock_out_updates_quantity_and_keeps_issue_record(self):
        department = Department.objects.create(name="Science")

        response = self.client.post(
            reverse("stock_out"),
            {
                "item": self.item.id,
                "quantity": 4,
                "date": "2026-12-03",
                "department": department.id,
                "recipient": "A. Teacher",
                "reference": "ISS-456",
                "notes": "Classroom use",
            },
        )

        self.assertRedirects(response, reverse("stock_out"))
        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, 6)
        movement = StockMovement.objects.get()
        self.assertEqual(movement.movement_type, StockMovement.MovementType.OUT)
        self.assertEqual(movement.department, department)
        self.assertEqual(movement.recipient, "A. Teacher")

        history = self.client.get(reverse("stock_out"))
        self.assertContains(history, "Issued stock history")
        self.assertContains(history, "ISS-456")
        self.assertContains(history, "A. Teacher")

    def test_stock_out_rejects_issue_larger_than_available_stock(self):
        response = self.client.post(
            reverse("stock_out"),
            {
                "item": self.item.id,
                "quantity": 11,
                "date": "2026-12-03",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "not enough stock available")
        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, 10)
        self.assertFalse(StockMovement.objects.exists())


class GeneratedReportApiTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="report-user")
        self.client.force_authenticate(user=self.user)

    def test_user_can_generate_save_and_retrieve_stock_report(self):
        category = Category.objects.create(name="Stationery")
        item = Item.objects.create(
            name="Exercise books",
            category=category,
            quantity=5,
            reorder_level=2,
        )
        StockMovement.objects.create(
            item=item,
            movement_type=StockMovement.MovementType.IN,
            quantity=5,
            date="2026-12-01",
        )
        StockMovement.objects.create(
            item=item,
            movement_type=StockMovement.MovementType.OUT,
            quantity=3,
            date="2026-12-04",
        )

        response = self.client.post(
            reverse("api_reports"),
            {
                "report_type": GeneratedReport.ReportType.STOCK,
                "start_date": "2026-12-01",
                "end_date": "2026-12-03",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        report = GeneratedReport.objects.get()
        self.assertEqual(report.created_by, self.user)
        self.assertEqual(report.data["rows"], [{
            "item": "Exercise books",
            "category": "Stationery",
            "opening_stock": 3,
            "stock_in": 5,
            "stock_out": 0,
            "current_stock": 8,
        }])
        self.assertEqual(response.data["id"], report.id)

        history = self.client.get(reverse("api_reports"))
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.data), 1)
        self.assertEqual(history.data[0]["data"], report.data)

    def test_report_generation_rejects_reversed_date_range(self):
        response = self.client.post(
            reverse("api_reports"),
            {
                "report_type": GeneratedReport.ReportType.LOW_STOCK,
                "start_date": "2026-12-04",
                "end_date": "2026-12-03",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(GeneratedReport.objects.exists())

    def test_users_only_see_their_own_saved_reports(self):
        GeneratedReport.objects.create(
            title="Private report",
            report_type=GeneratedReport.ReportType.STOCK,
            data={"rows": []},
            created_by=self.user,
        )
        another_user = get_user_model().objects.create_user(username="another-report-user")
        self.client.force_authenticate(user=another_user)

        response = self.client.get(reverse("api_reports"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])


class GeneratedReportPageTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="report-page-user")
        self.client.force_login(self.user)

    def test_report_page_generates_saves_and_displays_report(self):
        Item.objects.create(name="Markers", quantity=12, reorder_level=2)

        response = self.client.post(
            reverse("reports"),
            {
                "report_type": GeneratedReport.ReportType.STOCK,
                "start_date": "2026-12-01",
                "end_date": "2026-12-03",
            },
        )

        report = GeneratedReport.objects.get()
        self.assertEqual(report.created_by, self.user)
        self.assertRedirects(
            response,
            f"{reverse('reports')}?report={report.id}",
        )
        page = self.client.get(response.url)
        self.assertContains(page, "Markers")
        self.assertContains(page, "Saved reports")
