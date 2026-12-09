import * as App from "./app.js";

export function hoverToolTip(element, content, newID = Math.random()) {
    element.addEventListener("mouseenter", () => {App.appSingleton.appPushToolTip(newID, content)});
    element.addEventListener("mouseleave", () => {App.appSingleton.appDestroyToolTip(newID)});
}

/*
    returns as an object that contains {x, y}
*/
export function localCoords(element, cursorEvent) {
    let rect = element.getBoundingClientRect();
    return {
        x: cursorEvent.clientX - rect.left,
        y: cursorEvent.clientY - rect.top
    };
}

export function lerp(a, b, alpha) {
    return (a + ((b-a) * alpha));
}