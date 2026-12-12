import { expect, it } from "vite-plus/test";
import { DockGesture } from "@/lib/navigation/dock-gesture";

const rect = { left: 10, right: 310, width: 300, top: 500, bottom: 550 };
const point = (clientX: number, clientY = 525, pointerId = 1) => ({ clientX, clientY, pointerId });

it("selects one tab on drag and accepts the next immediate tap", () => {
	const gesture = new DockGesture();
	gesture.start(point(40), rect);
	expect(gesture.move(point(160))).toBe(2);
	expect(gesture.finish(point(160))).toBe("/budget");
	expect(gesture.blocksClick(1)).toBe(true);
	expect(gesture.blocksClick(0)).toBe(false);
	gesture.start(point(100), rect);
	expect(gesture.finish(point(104))).toBeNull();
	expect(gesture.blocksClick(1)).toBe(false);
});

it("cancels interrupted drags and vertical scroll gestures", () => {
	const gesture = new DockGesture();
	gesture.start(point(40), rect);
	gesture.move(point(160));
	expect(gesture.cancel(point(160))).toBe(true);
	expect(gesture.finish(point(160))).toBeUndefined();
	expect(gesture.blocksClick(1)).toBe(true);
	gesture.start(point(40), rect);
	gesture.move(point(50, 540));
	expect(gesture.finish(point(70, 550))).toBeUndefined();
	expect(gesture.blocksClick(1)).toBe(true);
});

it("ignores a second finger and releases outside the dock", () => {
	const gesture = new DockGesture();
	gesture.start(point(40), rect);
	gesture.move(point(210));
	expect(gesture.finish(point(210, 525, 2))).toBeUndefined();
	expect(gesture.finish(point(210, 400))).toBeNull();
	expect(gesture.blocksClick(1)).toBe(true);
});
