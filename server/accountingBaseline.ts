export const SYSTEM_ACCOUNT_BASELINE = [
  { code: "1101", nameAr: "الخزينة الرئيسية — LYD", category: "current_asset", normalBalance: "debit" },
  { code: "1102", nameAr: "درج الكاشير / نقطة البيع — LYD", category: "current_asset", normalBalance: "debit" },
  { code: "1103", nameAr: "أرصدة مزودي الخدمات والبطاقات", category: "current_asset", normalBalance: "debit" },
  { code: "1104", nameAr: "الحسابات البنكية والتحويلات", category: "current_asset", normalBalance: "debit" },
  { code: "1201", nameAr: "ذمم العملاء — آجل", category: "current_asset", normalBalance: "debit" },
  { code: "2101", nameAr: "محافظ العملاء الدائنة", category: "current_liability", normalBalance: "credit" },
  { code: "2201", nameAr: "ذمم الموردين ومزودي الخدمات", category: "current_liability", normalBalance: "credit" },
  { code: "3101", nameAr: "رأس المال والأرباح المبقاة", category: "equity", normalBalance: "credit" },
  { code: "4001", nameAr: "إيرادات مبيعات الخدمات الرقمية", category: "revenue", normalBalance: "credit" },
  { code: "4002", nameAr: "إيرادات متنوعة — فروقات تسوية نقدية", category: "revenue", normalBalance: "credit" },
  { code: "5001", nameAr: "تكلفة الخدمات الرقمية المباعة", category: "cost_of_sales", normalBalance: "debit" },
  { code: "5002", nameAr: "مصروفات نثرية وفروقات تسوية نقدية", category: "expense", normalBalance: "debit" },
] as const;

export const SYSTEM_ACCOUNT_CODES = new Set(SYSTEM_ACCOUNT_BASELINE.map(account => account.code));
