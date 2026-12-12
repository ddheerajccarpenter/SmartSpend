import { APP_NAV_DESTINATIONS } from "@/lib/tokens";

type Point = Pick<PointerEvent, "pointerId" | "clientX" | "clientY">;
type Bounds = Pick<DOMRect, "left" | "right" | "width" | "top" | "bottom">;

function positionAt(x: number, rect: Bounds) {
	const count = APP_NAV_DESTINATIONS.length;
	const position = ((x - rect.left) * count) / Math.max(rect.width, 1) - 0.5;
	return Math.max(0, Math.min(count - 1, position));
}

// One gesture per dock. The following native click belongs to a drag only
// until a new press starts. Keyboard activations never belong to a drag.
export class DockGesture {
	private drag: { id: number; x: number; y: number; rect: Bounds; moved: boolean } | null = null;
	private suppressClick = false;

	start(point: Point, rect: Bounds) {
		this.suppressClick = false;
		this.drag = { id: point.pointerId, x: point.clientX, y: point.clientY, rect, moved: false };
	}

	blocksClick(detail: number) {
		return detail !== 0 && this.suppressClick;
	}

	cancel(point: Point) {
		if (this.drag?.id !== point.pointerId) return false;
		this.drag = null;
		this.suppressClick = true;
		return true;
	}

	move(point: Point) {
		const drag = this.drag;
		if (!drag || drag.id !== point.pointerId) return;
		if (!drag.moved) {
			const dx = Math.abs(point.clientX - drag.x);
			const dy = Math.abs(point.clientY - drag.y);
			if (dy > dx && dy >= 8) {
				this.cancel(point);
				return;
			}
			if (dx < 8) return;
			drag.moved = true;
		}
		return positionAt(point.clientX, drag.rect);
	}

	// undefined ignores other fingers, null ends a gesture without a tab change.
	finish(point: Point) {
		const drag = this.drag;
		if (!drag || drag.id !== point.pointerId) return;
		this.drag = null;
		if (!drag.moved) return null;
		this.suppressClick = true;
		const { top, bottom, left, right } = drag.rect;
		if (
			point.clientX < left - 12 ||
			point.clientX > right + 12 ||
			point.clientY < top - 12 ||
			point.clientY > bottom + 12
		)
			return null;
		return APP_NAV_DESTINATIONS[Math.round(positionAt(point.clientX, drag.rect))].href;
	}
}
