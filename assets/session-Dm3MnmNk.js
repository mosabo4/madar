var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "session",
  "title": "جلسة عمل",
  "description": "ما قرأه وكيل وما فعله في جلسة واحدة. لكل جلسة ملف، فلا يكتب وكيلان في مكان واحد.",
  "type": "object",
  "required": ["agent", "status"],
  "properties": {
    "agent": {
      "type": "string",
      "title": "الوكيل",
      "format": "id",
      "x-to": ["agent"]
    },
    "started": {
      "type": "string",
      "title": "بدأت",
      "format": "date-time"
    },
    "ended": {
      "type": "string",
      "title": "انتهت",
      "format": "date-time"
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["open", "closed"],
      "x-names": {
        "open": "مفتوحة",
        "closed": "انتهت"
      },
      "x-tones": {
        "open": "busy",
        "closed": "off"
      },
      "default": "open"
    },
    "about": {
      "type": "string",
      "title": "موضوعها"
    },
    "read": {
      "type": "array",
      "title": "ما قرأه",
      "items": {
        "type": "string"
      },
      "description": "معرّفات السجلات التي أُعطيت له في السياق."
    },
    "applied": {
      "type": "array",
      "title": "قواعد طبّقها",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["rule"]
      },
      "description": "ما يؤكد الوكيل أنه عمل به."
    },
    "tasks": {
      "type": "array",
      "title": "المهام",
      "items": {
        "type": "string",
        "format": "id",
        "x-to": ["task"]
      }
    },
    "did": {
      "type": "array",
      "title": "أُنجز",
      "items": {
        "type": "string"
      }
    },
    "left": {
      "type": "array",
      "title": "بقي",
      "items": {
        "type": "string"
      }
    },
    "next": {
      "type": "array",
      "title": "التالي",
      "items": {
        "type": "string"
      }
    },
    "url": {
      "type": "string",
      "title": "رابط الجلسة",
      "format": "uri"
    }
  },
  "x-plural": "جلسات العمل",
  "x-folder": "sessions",
  "x-place": "project"
}
`;export{e as default};