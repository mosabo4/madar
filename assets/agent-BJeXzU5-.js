var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "agent",
  "title": "وكيل",
  "description": "نظام ذكاء اصطناعي يعمل على الذاكرة. التسجيل وحده لا يعني أنه اتصل بها.",
  "type": "object",
  "required": ["tool", "status"],
  "properties": {
    "title": {
      "type": "string",
      "title": "الاسم"
    },
    "tool": {
      "type": "string",
      "title": "الأداة"
    },
    "maker": {
      "type": "string",
      "title": "الجهة"
    },
    "model": {
      "type": "string",
      "title": "النموذج",
      "description": "يُترك فارغًا إذا كان يُعرف من توقيع التعديلات."
    },
    "connects": {
      "type": "string",
      "title": "طريقة الارتباط",
      "enum": ["git", "connector", "copy", "none"],
      "x-names": {
        "git": "Git من سطر الأوامر",
        "connector": "موصّل GitHub",
        "copy": "نسخ السياق ولصقه",
        "none": "لم يرتبط بعد"
      }
    },
    "twin": {
      "type": "string",
      "title": "حساب آخر لـ",
      "description": "يُكتب حين يكون لصاحب الذاكرة أكثر من حساب في الأداة نفسها. لكل حساب سجل واسم، فلا يُنسب عمل حساب إلى غيره.",
      "format": "id",
      "x-to": ["agent"]
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["registered", "paused", "retired"],
      "x-names": {
        "registered": "مسجل",
        "paused": "موقوف",
        "retired": "لم يعد مستعملًا"
      },
      "x-tones": {
        "registered": "good",
        "paused": "off",
        "retired": "off"
      },
      "default": "registered"
    },
    "names": {
      "type": "array",
      "title": "أسماؤه في السجلات",
      "items": {
        "type": "string"
      },
      "description": "كما تظهر في التعديلات وسجلات الجلسات."
    },
    "signs": {
      "type": "array",
      "title": "توقيعه في التعديلات",
      "items": {
        "type": "string"
      },
      "description": "نص في رسالة التعديل يدل عليه، مثل بريد التوقيع."
    },
    "may": {
      "type": "array",
      "title": "يستطيع",
      "items": {
        "type": "string",
        "enum": ["read", "write", "propose", "claim", "close"],
        "x-names": {
          "read": "القراءة",
          "write": "كتابة السجلات",
          "propose": "اقتراح القواعد والقرارات",
          "claim": "حجز المهام",
          "close": "إغلاق المهام بلا مراجعة"
        }
      }
    },
    "paths": {
      "type": "array",
      "title": "يكتب في",
      "items": {
        "type": "string"
      },
      "description": "مجلدات يُسمح له بالكتابة فيها. فارغ: كل المجلدات ما عدا المحمية."
    },
    "projects": {
      "type": "array",
      "title": "مشاريعه",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["project"]
      },
      "description": "فارغ: كل المشاريع."
    }
  },
  "x-plural": "الوكلاء",
  "x-ask": ["title", "tool", "connects", "may"],
  "x-folder": "agents",
  "x-file": "README.md",
  "x-place": "root",
  "x-owner": ["status", "may", "paths", "projects"]
}
`;export{e as default};