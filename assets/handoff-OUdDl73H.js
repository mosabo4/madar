var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "handoff",
  "title": "تسليم",
  "description": "مهمة تنتقل من وكيل إلى آخر، ومعها ما يحتاج إلى معرفته.",
  "type": "object",
  "required": ["from", "status"],
  "properties": {
    "from": {
      "type": "string",
      "title": "من",
      "format": "id",
      "x-to": ["agent"]
    },
    "to": {
      "type": "string",
      "title": "إلى",
      "description": "معرّف وكيل، أو any لأي وكيل."
    },
    "task": {
      "type": "string",
      "title": "المهمة",
      "format": "id",
      "x-to": ["task"]
    },
    "session": {
      "type": "string",
      "title": "الجلسة",
      "format": "id",
      "x-to": ["session"]
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["waiting", "accepted", "done"],
      "x-names": {
        "waiting": "ينتظر من يستلمه",
        "accepted": "استُلم",
        "done": "انتهى"
      },
      "x-tones": {
        "waiting": "wait",
        "accepted": "busy",
        "done": "good"
      },
      "default": "waiting"
    },
    "accepted_by": {
      "type": "string",
      "title": "استلمه",
      "format": "id",
      "x-to": ["agent"]
    },
    "accepted_at": {
      "type": "string",
      "title": "وقت الاستلام",
      "format": "date-time"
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
    "beware": {
      "type": "array",
      "title": "انتبه إلى",
      "items": {
        "type": "string"
      }
    }
  },
  "x-plural": "التسليمات",
  "x-folder": "handoffs",
  "x-place": "project"
}
`;export{e as default};