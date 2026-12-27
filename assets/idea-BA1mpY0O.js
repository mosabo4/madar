var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "idea",
  "title": "فكرة",
  "description": "فكرة لمشروع قائم أو لمشروع لم يبدأ. تبقى محفوظة إلى أن يأتي وقتها.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "الفكرة",
      "format": "long",
      "x-body": true
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["new", "kept", "approved", "done", "rejected"],
      "x-names": {
        "new": "مقترحة",
        "kept": "محفوظة لوقتها",
        "approved": "معتمدة",
        "done": "نُفذت",
        "rejected": "مرفوضة"
      },
      "x-tones": {
        "new": "wait",
        "kept": "busy",
        "approved": "good",
        "done": "good",
        "rejected": "off"
      },
      "default": "new"
    },
    "when": {
      "type": "string",
      "title": "وقتها",
      "description": "المرحلة أو الحدث الذي يأتي عنده وقتها، مثل: مرحلة الحلول. بلا وقت تبقى حتى يبدأ بها صاحبها."
    },
    "then": {
      "type": "string",
      "title": "حين يأتي وقتها",
      "enum": ["remind", "do"],
      "x-names": {
        "remind": "يذكّرني بها المساعد",
        "do": "ينفذها المساعد"
      }
    },
    "became": {
      "type": "string",
      "title": "صارت",
      "format": "id",
      "x-to": ["project", "task"]
    },
    "result": {
      "type": "string",
      "title": "ما فُعل بها",
      "format": "long"
    },
    "why_rejected": {
      "type": "string",
      "title": "سبب الرفض",
      "format": "long"
    },
    "code": {
      "type": "string",
      "title": "الرمز"
    }
  },
  "x-plural": "الأفكار",
  "x-ask": ["title", "text", "when", "then", "projects"],
  "x-folder": "ideas",
  "x-place": "any",
  "x-owner": ["status"]
}
`;export{e as default};