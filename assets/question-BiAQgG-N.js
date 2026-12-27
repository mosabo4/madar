var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "question",
  "title": "سؤال",
  "description": "ما سُئل عنه صاحب الذاكرة في المحادثة وبقي بلا جواب. يمضي العمل بالقرار المؤقت حتى يصل الجواب.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "السؤال",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["open", "answered", "dropped"],
      "x-names": {
        "open": "ينتظر جوابك",
        "answered": "أُجيب",
        "dropped": "لم يعد مطلوبًا"
      },
      "x-tones": {
        "open": "wait",
        "answered": "good",
        "dropped": "off"
      },
      "default": "open"
    },
    "priority": {
      "type": "string",
      "title": "الأولوية",
      "enum": ["high", "normal", "low"],
      "x-names": {
        "high": "عالية",
        "normal": "عادية",
        "low": "منخفضة"
      },
      "default": "normal"
    },
    "why": {
      "type": "string",
      "title": "لماذا مهم",
      "format": "long"
    },
    "interim": {
      "type": "string",
      "title": "القرار المؤقت",
      "description": "ما يُعمل به حتى يصل الجواب.",
      "format": "long"
    },
    "options": {
      "type": "array",
      "title": "الخيارات",
      "items": {
        "type": "string"
      },
      "description": "أجوبة ممكنة يختار منها."
    },
    "answer": {
      "type": "string",
      "title": "الجواب",
      "format": "long"
    },
    "answered": {
      "type": "string",
      "title": "أُجيب في",
      "format": "date"
    },
    "code": {
      "type": "string",
      "title": "الرمز"
    }
  },
  "x-plural": "الأسئلة",
  "x-ask": ["title", "text", "why", "options"],
  "x-folder": "questions",
  "x-place": "any"
}
`;export{e as default};