// The words on the buttons, from src/i18n/ar.ts: [English, Arabic]. The flows use them as ${output.w.name}.
var words = {
  "loadDemo": [
    "Load Demo Company",
    "تحميل شركة تجريبية"
  ],
  "signIn": [
    "Sign in",
    "تسجيل الدخول"
  ],
  "username": [
    "Username",
    "اسم المستخدم"
  ],
  "password": [
    "Password",
    "كلمة المرور"
  ],
  "myAccount": [
    "My Account",
    "حسابي"
  ],
  "signOut": [
    "Sign out",
    "تسجيل الخروج"
  ],
  "dashboard": [
    "Dashboard",
    "لوحة التحكم"
  ],
  "customers": [
    "Customers",
    "العملاء"
  ],
  "vendors": [
    "Vendors",
    "الموردون"
  ],
  "accounting": [
    "Accounting",
    "المحاسبة"
  ],
  "reporting": [
    "Reporting",
    "التقارير"
  ],
  "salesInvoices": [
    "Sales Invoices",
    "فواتير المبيعات"
  ],
  "add": [
    "New",
    "جديد"
  ],
  "customer": [
    "Customer",
    "العميل"
  ],
  "addLine": [
    "Add a line",
    "إضافة سطر"
  ],
  "description": [
    "Description",
    "الوصف"
  ],
  "unitPrice": [
    "Unit Price",
    "سعر الوحدة"
  ],
  "confirm": [
    "Confirm",
    "تأكيد"
  ],
  "register": [
    "Register Payment",
    "تسجيل دفعة"
  ],
  "pdf": [
    "Download PDF",
    "تنزيل PDF"
  ],
  "amount": [
    "Amount",
    "المبلغ"
  ],
  "bankCash": [
    "Bank / Cash",
    "البنك / الصندوق"
  ],
  "create": [
    "Create",
    "إنشاء"
  ],
  "notPaid": [
    "Not Paid",
    "غير مدفوعة"
  ],
  "exportBackup": [
    "Export Backup",
    "تصدير نسخة احتياطية"
  ],
  "scan": [
    "Scan Paper",
    "مسح ورقة"
  ],
  "upload": [
    "Upload PDF / Photo",
    "رفع PDF / صورة"
  ],
  "ok": [
    "OK",
    "حسناً"
  ],
  "cancel": [
    "Cancel",
    "إلغاء"
  ],
  "save": [
    "Save",
    "حفظ"
  ],
  "search": [
    "Search…",
    "بحث…"
  ],
  "savingFailed": [
    "Saving failed",
    "فشل الحفظ"
  ],
  "receiveMoney": [
    "Receive Money",
    "قبض مبلغ"
  ],
  "receiptVoucher": [
    "Receipt Voucher",
    "سند قبض"
  ],
  "createCompany": [
    "Create Company",
    "إنشاء الشركة"
  ],
  "companyName": [
    "Company Name",
    "اسم الشركة"
  ],
  "confirmPassword": [
    "Confirm Password",
    "تأكيد كلمة المرور"
  ]
};
var i = L === 'ar' ? 1 : 0;
output.shop = ['Al Noor Stores', 'متجر النور'][i];
output.company = ['Al Bahja Trading', 'البهجة للتجارة'][i];
output.item = ['Cement', 'أسمنت'][i];
output.w = {};
output.b = {}; // the same words on a button, which the iPhone reads together with its icon ("<icon>, Confirm")
for (var k in words) {
  output.w[k] = words[k][i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  output.b[k] = '(.*, )?' + output.w[k] + '.*';
}
