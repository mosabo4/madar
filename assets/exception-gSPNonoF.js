var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "exception",
  "title": "استثناء",
  "description": "إذن بتجاوز قاعدة إلزامية في مكان محدد. لا يعمل به أحد حتى يعتمده صاحب الذاكرة.",
  "type": "object",
  "required": ["rule", "reason", "status"],
  "properties": {
    "rule": {
      "type": "string",
      "title": "القاعدة",
      "format": "id",
      "x-to": ["rule"]
    },
    "task": {
      "type": "string",
      "title": "المهمة",
      "format": "id",
      "x-to": ["task"]
    },
    "reason": {
      "type": "string",
      "title": "السبب",
      "format": "long"
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["proposed", "approved", "rejected", "ended"],
      "x-names": {
        "proposed": "مقترح",
        "approved": "معتمد",
        "rejected": "مرفوض",
        "ended": "انتهى"
      },
      "x-tones": {
        "proposed": "wait",
        "approved": "good",
        "rejected": "off"
      },
      "default": "proposed"
    },
    "until": {
      "type": "string",
      "title": "ينتهي في",
      "format": "date"
    }
  },
  "x-plural": "الاستثناءات",
  "x-ask": ["title", "rule", "reason", "until"],
  "x-folder": "exceptions",
  "x-place": "any",
  "x-owner": ["status"]
}
`;export{e as default};