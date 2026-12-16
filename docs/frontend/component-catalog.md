# DATACENTER UI Component Catalog

All shared UI primitives live in `src/components/ui`. Prefer these components over one-off styling so that the interface remains visually consistent.

## Foundations

- `Button`: primary, secondary, outline, ghost, danger; sizes sm, md, lg, icon.
- `Input`: shared form input with focus treatment.
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
- `Badge`: default, success, warning, danger, info, outline.
- `DataTable`, `DataTableHead`, `DataTableCell`.

## Overlays and interaction

- `Dialog`: Radix Dialog primitive with portal, overlay, focus management, and close control.
- `DropdownMenu`: Radix Dropdown Menu primitive.
- `Tooltip`: Radix Tooltip primitive; app-level provider is mounted in the root layout.
- `CommandPalette`: global Ctrl/Cmd + K navigation search. Unimplemented routes are intentionally disabled.
- `Toaster`: global Sonner notification viewport.

## Example

```tsx
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function ServiceCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>API service</CardTitle>
        <Badge variant="success">Healthy</Badge>
      </CardHeader>
      <CardContent>
        <Button variant="outline" size="sm">View service</Button>
      </CardContent>
    </Card>
  );
}
```

## Rules

- Use semantic HTML and accessible names.
- Prefer Radix primitives for focus-managed overlays and menus.
- Do not use color alone to communicate status.
- Toasts are for transient feedback, not destructive-operation confirmation.
- Destructive operations require a dedicated confirmation flow and server-side authorization.
- Components are presentation primitives; they do not enforce application permissions.
