/** Keep pooled HUD nodes intact when a frame repeats their presentation. */
export function setHudAttribute(node: Element, name: string, value: string): void {
    if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

export function setHudHidden(node: HTMLElement, hidden: boolean): boolean {
    if (node.hidden === hidden) return false;
    node.hidden = hidden;
    return true;
}

export function setHudProperty(style: CSSStyleDeclaration, name: string, value: string): void {
    if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
}

export function setHudText(node: HTMLElement, text: string): void {
    if (node.textContent !== text) node.textContent = text;
}
