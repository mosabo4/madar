var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "issue",
  "title": "مشكلة",
  "description": "خطأ وقع، وسببه، وحله إن وُجد.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "ما حدث",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["open", "solved"],
      "x-names": {
        "open": "لم تُحل",
        "solved": "حُلّت"
      },
      "x-tones": {
        "open": "wait",
        "solved": "good"
      },
      "default": "open"
    },
    "cause": {
      "type": "string",
      "title": "السبب",
      "format": "long"
    },
    "fix": {
      "type": "string",
      "title": "الحل",
      "format": "long"
    },
    "lesson": {
      "type": "string",
      "title": "الدرس",
      "format": "id",
      "x-to": ["lesson"]
    },
    "agent": {
      "type": "string",
      "title": "وقعت من",
      "description": "يُكتب فقط إذا أثبته سجل.",
      "format": "id",
      "x-to": ["agent"]
    }
  },
  "x-plural": "المشاكل والحلول",
  "x-ask": ["title", "text", "cause", "fix"],
  "x-folder": "issues",
  "x-place": "any"
}
`;export{e as default};