var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "review",
  "title": "تقييم",
  "description": "حكمك على عمل وكيل.",
  "type": "object",
  "required": ["agent", "verdict"],
  "properties": {
    "agent": {
      "type": "string",
      "title": "الوكيل",
      "format": "id",
      "x-to": ["agent"]
    },
    "verdict": {
      "type": "string",
      "title": "الحكم",
      "enum": ["good", "changes", "rejected"],
      "x-names": {
        "good": "قبلته",
        "changes": "يحتاج تعديلًا",
        "rejected": "رفضته"
      },
      "x-tones": {
        "good": "good",
        "changes": "wait",
        "rejected": "off"
      }
    },
    "rating": {
      "type": "integer",
      "title": "تقييمك",
      "minimum": 1,
      "maximum": 5
    },
    "text": {
      "type": "string",
      "title": "ملاحظاتك",
      "format": "long",
      "x-body": true
    },
    "about": {
      "type": "string",
      "title": "عن",
      "format": "id",
      "x-to": ["task", "session", "handoff"]
    },
    "date": {
      "type": "string",
      "title": "متى",
      "format": "date"
    }
  },
  "x-plural": "التقييمات",
  "x-ask": ["title", "verdict", "rating", "text"],
  "x-folder": "reviews",
  "x-place": "agent",
  "x-owner": ["verdict", "rating", "text"]
}
`;export{e as default};