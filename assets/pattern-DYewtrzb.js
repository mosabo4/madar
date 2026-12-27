var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "pattern",
  "title": "نمط تصميمي",
  "description": "أسلوب في التصميم: خصائصه، ومتى يصلح ومتى لا يصلح.",
  "type": "object",
  "properties": {
    "title": {
      "type": "string",
      "title": "الاسم"
    },
    "text": {
      "type": "string",
      "title": "الوصف",
      "format": "long",
      "x-body": true
    },
    "traits": {
      "type": "array",
      "title": "الخصائص",
      "items": {
        "type": "string"
      }
    },
    "good_for": {
      "type": "array",
      "title": "متى يُستعمل",
      "items": {
        "type": "string"
      }
    },
    "not_for": {
      "type": "array",
      "title": "متى لا يُستعمل",
      "items": {
        "type": "string"
      }
    },
    "pros": {
      "type": "array",
      "title": "مميزاته",
      "items": {
        "type": "string"
      }
    },
    "cons": {
      "type": "array",
      "title": "عيوبه",
      "items": {
        "type": "string"
      }
    },
    "rating": {
      "type": "integer",
      "title": "تقييمك",
      "minimum": 1,
      "maximum": 5
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["current", "maybe", "old"],
      "x-names": {
        "current": "صالح",
        "maybe": "للتجربة",
        "old": "تُرك"
      },
      "x-tones": {
        "maybe": "wait",
        "old": "off"
      },
      "default": "maybe"
    },
    "used_in": {
      "type": "array",
      "title": "استُعمل في",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["project"]
      }
    }
  },
  "x-plural": "الأنماط التصميمية",
  "x-ask": ["title", "text", "good_for", "not_for"],
  "x-folder": "knowledge/design/patterns",
  "x-place": "root"
}
`;export{e as default};