var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "idea",
  "title": "فكرة",
  "description": "فكرة أو تحسين مقترح. تخص مشروعًا أو أكثر.",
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
      "enum": ["new", "approved", "done", "rejected"],
      "x-names": {
        "new": "جديدة",
        "approved": "معتمدة",
        "done": "نُفذت",
        "rejected": "مرفوضة"
      },
      "x-tones": {
        "new": "wait",
        "approved": "good",
        "done": "good",
        "rejected": "off"
      },
      "default": "new"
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
  "x-ask": ["title", "text", "projects"],
  "x-folder": "ideas",
  "x-place": "any",
  "x-owner": ["status"]
}
`;export{e as default};