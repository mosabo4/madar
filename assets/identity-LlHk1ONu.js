var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "identity",
  "title": "هوية بصرية",
  "description": "هوية كاملة يمكن استعمالها في أكثر من مشروع. قيمها في tokens.json بجانبها.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "title": {
      "type": "string",
      "title": "الاسم"
    },
    "text": {
      "type": "string",
      "title": "وصف الهوية",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["draft", "current", "previous", "archived"],
      "x-names": {
        "draft": "مسودة",
        "current": "مستعملة",
        "previous": "سابقة",
        "archived": "مؤرشفة"
      },
      "x-tones": {
        "draft": "wait",
        "current": "good",
        "previous": "off",
        "archived": "off"
      },
      "default": "draft"
    },
    "project": {
      "type": "string",
      "title": "مشروعها الأصلي",
      "format": "id",
      "x-to": ["project"]
    },
    "based_on": {
      "type": "string",
      "title": "مبنية على",
      "description": "الهوية التي بُنيت عليها. لا تتغير الأصلية بهذا.",
      "format": "id",
      "x-to": ["identity"]
    },
    "changes": {
      "x-with": "based_on",
      "type": "array",
      "title": "ما تغيّر عن الأصل",
      "items": {
        "type": "string"
      }
    },
    "version": {
      "type": "string",
      "title": "الإصدار"
    },
    "tokens": {
      "type": "string",
      "title": "ملف القيم",
      "description": "عادةً tokens.json: الألوان والخطوط والمسافات بصيغة Design Tokens."
    },
    "outputs": {
      "type": "array",
      "title": "تصلح لـ",
      "items": {
        "type": "string",
        "enum": ["app", "website", "report", "slides", "map", "chart", "code", "text", "data"],
        "x-names": {
          "app": "تطبيق",
          "website": "موقع",
          "report": "تقرير",
          "slides": "عرض",
          "map": "خريطة",
          "chart": "رسم بياني",
          "code": "كود",
          "text": "نص",
          "data": "بيانات"
        }
      }
    },
    "good_for": {
      "type": "array",
      "title": "استعملها في",
      "items": {
        "type": "string"
      }
    },
    "not_for": {
      "type": "array",
      "title": "لا تستعملها في",
      "items": {
        "type": "string"
      }
    },
    "figma": {
      "type": "array",
      "title": "ملفات Figma",
      "items": {
        "type": "string",
        "format": "uri"
      }
    },
    "assets": {
      "type": "array",
      "title": "ملفات الأصول",
      "items": {
        "type": "string"
      }
    },
    "rating": {
      "type": "integer",
      "title": "تقييمك",
      "minimum": 1,
      "maximum": 5
    }
  },
  "x-plural": "الهويات البصرية",
  "x-ask": ["title", "text", "project", "good_for"],
  "x-folder": "knowledge/design/identities",
  "x-file": "README.md",
  "x-place": "root",
  "x-owner": ["status"]
}
`;export{e as default};