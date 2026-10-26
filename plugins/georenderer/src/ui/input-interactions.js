// 输入框的回车只提交当前编辑，避免冒泡到 Blockbench 的弹窗确认快捷键。
export function attachInputInteractions(input) {
	if (input.type !== 'number' && input.type !== 'text') return;
	const emit = type => {
		const EventClass = input.ownerDocument?.defaultView?.Event || Event;
		input.dispatchEvent(new EventClass(type, { bubbles: true }));
	};
	for (const type of ['keydown', 'keypress', 'keyup']) {
		input.addEventListener(type, event => {
			if (event.key !== 'Enter') return;
			event.stopPropagation();
			if (event.isComposing || event.keyCode === 229) return;
			event.preventDefault();
			if (type === 'keydown' && !event.repeat) emit('change');
		});
	}
	if (input.type !== 'number') return;

	const bound = (raw, fallback) => {
		const value = String(raw).trim() === '' ? NaN : Number(raw);
		if (!Number.isFinite(value)) return fallback;
		const min = input.min === '' ? -Infinity : Number(input.min);
		const max = input.max === '' ? Infinity : Number(input.max);
		return Math.min(max, Math.max(min, value));
	};
	let validValue = bound(input.value, 0);
	input.addEventListener('focus', () => { validValue = bound(input.value, validValue); });
	// 在各面板的 change 回调之前归一化，保证显示值与实际渲染值一致。
	input.addEventListener('change', () => {
		validValue = bound(input.value, validValue);
		input.value = String(validValue);
	}, true);
	input.setAttribute('title', '单击输入；按住左右拖动调整数值；Shift 加速；回车确认');
	let drag = null;
	let suppressClick = false;
	input.addEventListener('pointerdown', event => {
		if (event.button !== 0 || event.isPrimary === false || input.disabled || input.readOnly || drag) return;
		validValue = bound(input.value, validValue);
		drag = { id: event.pointerId, x: event.clientX, value: validValue, moved: false };
		suppressClick = false;
		input.setPointerCapture(event.pointerId);
	});
	input.addEventListener('pointermove', event => {
		if (!drag || drag.id !== event.pointerId) return;
		const dx = event.clientX - drag.x;
		if (!drag.moved && Math.abs(dx) < 4) return;
		drag.moved = true;
		suppressClick = true;
		input.setAttribute('data-scrubbing', 'true');
		event.preventDefault();
		const step = Number(input.step) > 0 ? Number(input.step) : 1;
		const next = bound(Number((drag.value + Math.trunc(dx / 4) * step * (event.shiftKey ? 10 : 1)).toPrecision(12)), validValue);
		if (next === validValue) return;
		input.value = String(next);
		validValue = next;
		emit('input');
		emit('change');
	});
	const finish = event => {
		if (!drag || drag.id !== event.pointerId) return;
		const id = drag.id;
		drag = null;
		input.removeAttribute('data-scrubbing');
		if (input.hasPointerCapture(id)) input.releasePointerCapture(id);
	};
	for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) input.addEventListener(type, finish);
	input.addEventListener('selectstart', event => { if (drag?.moved) event.preventDefault(); });
	input.addEventListener('click', event => {
		if (!suppressClick) return;
		suppressClick = false;
		event.preventDefault();
		event.stopImmediatePropagation();
	}, true);
}
