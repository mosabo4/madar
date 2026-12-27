var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "inbox",
  "title": "وارد",
  "description": "فكرة أو تعليمة أو ملاحظة كُتبت بسرعة، وتنتظر ترتيبها.",
  "type": "object",
  "required": ["status"],
  "properties": {
    "text": {
      "type": "string",
      "title": "النص",
      "format": "long",
      "x-body": true
    },
    "project": {
      "type": "string",
      "title": "المشروع",
      "format": "id",
      "x-to": ["project"]
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["new", "sorted"],
      "x-names": {
        "new": "ينتظر الترتيب",
        "sorted": "رُتّب"
      },
      "x-tones": {
        "new": "wait",
        "sorted": "off"
      },
      "default": "new"
    },
    "became": {
      "type": "string",
      "title": "صار",
      "format": "id",
      "x-to": []
    }
  },
  "x-plural": "الوارد",
  "x-folder": "inbox",
  "x-place": "root"
}
`;export{e as default};