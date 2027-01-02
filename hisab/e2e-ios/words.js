// The words on the buttons, from src/i18n/ar.ts: [English, Arabic]. The flows use them as ${output.w.name}.
var words = {
  "loadDemo": [
    "Load Demo Company",
    "تحميل شركة تجريبية"
  ],
  "registerMine": [
    "Register my company",
    "تسجيل شركتي"
  ],
  "backToDemo": [
    "Back to the demo",
    "العودة إلى النسخة التجريبية"
  ],
  "openDemo": [
    "Open the demo",
    "فتح النسخة التجريبية"
  ],
  "backToCompany": [
    "Back to my company",
    "العودة إلى شركتي"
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
  "date": [
    "Date",
    "التاريخ"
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
  "onlyAdministrator": [
    "Only an administrator can change the company settings.",
    "يمكن لمدير النظام فقط تغيير إعدادات الشركة."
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
  ],
  "fullName": [
    "Full Name",
    "الاسم الكامل"
  ],
  "temporaryPassword": [
    "Temporary Password",
    "كلمة المرور المؤقتة"
  ],
  "changePassword": [
    "Change Password",
    "تغيير كلمة المرور"
  ],
  "administratorsOnly": [
    "Administrators only",
    "لمدير النظام فقط"
  ],
  "newPayroll": [
    "New Payroll",
    "مسير رواتب جديد"
  ],
  "postPayroll": [
    "Post Payroll",
    "ترحيل الرواتب"
  ],
  "paySalaries": [
    "Pay Salaries",
    "صرف الرواتب"
  ],
  "pay": [
    "Pay",
    "صرف"
  ],
  "paid": [
    "Paid",
    "مدفوعة"
  ],
  "restoreFromBackup": [
    "Restore from Backup",
    "الاستعادة من نسخة احتياطية"
  ],
  "restore": [
    "Restore",
    "استعادة"
  ],
  "deleteCompany": [
    "Delete Company",
    "حذف الشركة"
  ],
  "deleteEverything": [
    "Delete Everything",
    "حذف الكل"
  ],
  "yesErase": [
    "Yes, erase",
    "نعم، امسح"
  ]
};
var i = L === 'ar' ? 1 : 0;
output.shop = ['Al Noor Stores', 'متجر النور'][i];
output.company = ['Al Bahja Trading', 'البهجة للتجارة'][i];
output.item = ['Cement', 'أسمنت'][i];
output.employee = ['Sara Al Balushi', 'سارة البلوشي'][i];
output.month = [
  ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
][i][new Date().getMonth()];
output.w = {};
output.b = {}; // the same words on a button, which the iPhone reads together with its icon ("<icon>, Confirm")
for (var k in words) {
  output.w[k] = words[k][i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  output.b[k] = '(.*, )?' + output.w[k] + '.*';
}
