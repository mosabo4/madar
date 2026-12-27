var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "showcase",
  "title": "تصميم مقيّم",
  "description": "نتيجة تصميم حقيقية وحكمك عليها، ليتعلم منها المساعدون.",
  "type": "object",
  "required": ["verdict"],
  "properties": {
    "verdict": {
      "type": "string",
      "title": "الحكم",
      "enum": ["liked", "mixed", "rejected"],
      "x-names": {
        "liked": "أعجبني",
        "mixed": "أعجبني بعضه",
        "rejected": "لم يعجبني"
      },
      "x-tones": {
        "liked": "good",
        "mixed": "wait",
        "rejected": "off"
      }
    },
    "kind": {
      "type": "string",
      "title": "نوع التصميم",
      "enum": ["app", "website", "report", "slides", "map", "chart", "icon", "scene"],
      "x-names": {
        "app": "تطبيق",
        "website": "موقع",
        "report": "تقرير",
        "slides": "عرض",
        "map": "خريطة",
        "chart": "رسم بياني",
        "icon": "أيقونة",
        "scene": "مشهد"
      }
    },
    "project": {
      "type": "string",
      "title": "المشروع",
      "format": "id",
      "x-to": ["project"]
    },
    "date": {
      "type": "string",
      "title": "متى",
      "format": "date"
    },
    "words": {
      "type": "string",
      "title": "كلامك عنه",
      "description": "كما قلته.",
      "format": "long"
    },
    "rating": {
      "type": "integer",
      "title": "تقييمك",
      "minimum": 1,
      "maximum": 5
    },
    "reasons": {
      "type": "array",
      "title": "الأسباب",
      "items": {
        "type": "string"
      }
    },
    "problems": {
      "type": "array",
      "title": "المشاكل",
      "items": {
        "type": "string"
      }
    },
    "learned": {
      "type": "array",
      "title": "الدروس",
      "items": {
        "type": "string"
      }
    },
    "instead": {
      "type": "string",
      "title": "البديل المعتمد",
      "format": "long"
    },
    "identity": {
      "type": "string",
      "title": "الهوية",
      "format": "id",
      "x-to": ["identity"]
    }
  },
  "x-plural": "أعجبني ولم يعجبني",
  "x-ask": ["title", "verdict", "project", "reasons"],
  "x-folder": "knowledge/design/showcase",
  "x-place": "root",
  "x-owner": ["verdict", "words", "rating"]
}
`;export{e as default};