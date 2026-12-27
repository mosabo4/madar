var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "resource",
  "title": "مورد",
  "description": "مرجع أو أداة أو قالب يُرجع إليه.",
  "type": "object",
  "required": ["kind"],
  "properties": {
    "kind": {
      "type": "string",
      "title": "النوع",
      "enum": ["study", "site", "prompt", "tool", "library", "template", "asset", "workflow", "example"],
      "x-names": {
        "study": "دراسة أو مرجع",
        "site": "موقع",
        "prompt": "برومبت ناجح",
        "tool": "أداة أو برنامج",
        "library": "مكتبة برمجية",
        "template": "قالب",
        "asset": "أصل تصميم",
        "workflow": "طريقة عمل",
        "example": "مثال"
      }
    },
    "text": {
      "type": "string",
      "title": "ما فائدته",
      "format": "long",
      "x-body": true
    },
    "url": {
      "type": "string",
      "title": "الرابط",
      "format": "uri"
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
        "current": "مستعمل",
        "maybe": "للتجربة",
        "old": "تُرك"
      },
      "x-tones": {
        "old": "off",
        "maybe": "wait"
      },
      "default": "current"
    },
    "prompt": {
      "type": "string",
      "title": "نص البرومبت",
      "format": "long"
    },
    "license": {
      "type": "string",
      "title": "الترخيص"
    }
  },
  "x-plural": "الموارد",
  "x-ask": ["title", "kind", "url", "text"],
  "x-folder": "resources",
  "x-place": "any"
}
`;export{e as default};