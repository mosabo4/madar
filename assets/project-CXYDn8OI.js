var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "project",
  "title": "مشروع",
  "description": "تعريف المشروع: ما هو، وأين وصل، وبماذا يرتبط. هو ملف README.md في مجلد المشروع.",
  "type": "object",
  "required": ["about", "status"],
  "properties": {
    "title": {
      "type": "string",
      "title": "الاسم"
    },
    "about": {
      "type": "string",
      "title": "النبذة",
      "description": "جملة أو جملتان: ما المشروع ولمن.",
      "format": "long"
    },
    "goals": {
      "type": "array",
      "title": "الأهداف",
      "items": {
        "type": "string"
      }
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["idea", "active", "paused", "done"],
      "x-names": {
        "idea": "فكرة",
        "active": "يُعمل عليه",
        "paused": "متوقف",
        "done": "منتهٍ"
      },
      "x-tones": {
        "idea": "wait",
        "active": "good",
        "paused": "off",
        "done": "off"
      },
      "default": "active"
    },
    "started": {
      "type": "string",
      "title": "بدأ في",
      "format": "date"
    },
    "trace": {
      "type": "string",
      "title": "أقدم أثر معروف",
      "description": "أقدم يوم يثبت أن العمل كان قائمًا فيه، مثل أول تعديل في مستودعه. يُكتب حين لا يُعرف يوم البداية.",
      "format": "date"
    },
    "ended": {
      "type": "string",
      "title": "انتهى في",
      "format": "date"
    },
    "stage": {
      "type": "string",
      "title": "المرحلة",
      "description": "أين وصل الآن، بكلمات."
    },
    "next": {
      "type": "string",
      "title": "الخطوة التالية",
      "format": "long"
    },
    "identity": {
      "type": "string",
      "title": "الهوية البصرية",
      "description": "الهوية المعتمدة في هذا المشروع.",
      "format": "id",
      "x-to": ["identity"]
    },
    "repos": {
      "type": "array",
      "title": "المستودعات",
      "items": {
        "type": "object",
        "title": "مستودع",
        "required": ["full"],
        "properties": {
          "full": {
            "type": "string",
            "title": "المستودع",
            "description": "owner/name"
          },
          "role": {
            "type": "string",
            "title": "فيه",
            "description": "كود، مكتبة مراجع…"
          },
          "branch": {
            "type": "string",
            "title": "الفرع"
          }
        }
      },
      "description": "مستودعات GitHub الخاصة بالمشروع."
    },
    "tools": {
      "type": "array",
      "title": "روابط الأدوات",
      "items": {
        "type": "object",
        "title": "رابط",
        "required": ["title", "url"],
        "properties": {
          "title": {
            "type": "string",
            "title": "الاسم"
          },
          "url": {
            "type": "string",
            "title": "الرابط",
            "format": "uri"
          },
          "kind": {
            "type": "string",
            "title": "النوع",
            "description": "Figma، موقع، متجر…"
          }
        }
      },
      "description": "Figma والموقع المنشور وغيرهما."
    },
    "progress": {
      "type": "object",
      "title": "الإنجاز",
      "description": "اختياري. يُكتب فقط إذا كان للمشروع نطاق يمكن عدّه.",
      "required": ["done", "of"],
      "properties": {
        "done": {
          "type": "number",
          "title": "أُنجز"
        },
        "of": {
          "type": "number",
          "title": "من"
        },
        "what": {
          "type": "string",
          "title": "ماذا نعدّ"
        }
      }
    },
    "sections": {
      "type": "array",
      "title": "أقسام خاصة",
      "items": {
        "type": "object",
        "title": "قسم",
        "required": ["title"],
        "properties": {
          "title": {
            "type": "string",
            "title": "الاسم"
          },
          "folder": {
            "type": "string",
            "title": "المجلد",
            "description": "اختياري. مجلد داخل المشروع"
          },
          "type": {
            "type": "string",
            "title": "النوع",
            "description": "اختياري. نوع سجلات من system/schemas"
          }
        }
      },
      "description": "أقسام تخص هذا المشروع وحده. يظهر في القسم ما في مجلده، وسجلات نوعه، وكل سجل كُتب فيه section باسم القسم."
    },
    "hide": {
      "type": "array",
      "title": "أقسام مخفية",
      "items": {
        "type": "string"
      },
      "description": "أنواع لا يحتاج إليها هذا المشروع."
    },
    "color": {
      "type": "string",
      "title": "اللون",
      "description": "لون نجم المشروع في المجرة."
    },
    "order": {
      "type": "number",
      "title": "الترتيب"
    }
  },
  "x-plural": "المشاريع",
  "x-ask": ["title", "about", "goals", "next"],
  "x-folder": "projects",
  "x-file": "README.md",
  "x-place": "root"
}
`;export{e as default};