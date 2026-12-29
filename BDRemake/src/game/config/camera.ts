/** Screen pixels per world pixel. Keep it an integer to get uniform, crisp pixel-art. */
export const PIXEL_SCALE = 2;

/** Zoom steps below the maximum zoom (`PIXEL_SCALE`), each one removing `ZOOM_STEP_RATIO` of it. */
export const ZOOM_STEP_RATIO = 0.1;
export const MAX_ZOOM_OUT_STEPS = 5;

/** Zoom in screen pixels per world pixel for a number of steps zoomed out from the maximum. */
export function zoomForStep(zoomOutSteps: number): number {
	return PIXEL_SCALE * (1 - zoomOutSteps * ZOOM_STEP_RATIO);
}

/** Zoom the camera starts from when a cave loads, before zooming in on the player. */
export const INTRO_START_ZOOM = zoomForStep(MAX_ZOOM_OUT_STEPS);
