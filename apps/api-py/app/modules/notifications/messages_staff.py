"""Xodimlarga (admin panel qo'ng'iroqchasi) bildirishnoma matnlari (uz/ru/en)"""

from app.modules.notifications.messages import Template, _t

STAFF_TEXTS: dict[str, Template] = {
    "order": _t(
        ("Yangi buyurtma {number}", "Новый заказ {number}", "New order {number}"),
        ("{customer} · {total}", "{customer} · {total}", "{customer} · {total}"),
    ),
    "request": _t(
        ("Yozma murojaat {number}", "Письменный запрос {number}", "Written request {number}"),
        ("{customer}: {text}", "{customer}: {text}", "{customer}: {text}"),
    ),
    "receipt": _t(
        ("Yangi chek: {amount}", "Новый чек: {amount}", "New receipt: {amount}"),
        ("{customer}{order}", "{customer}{order}", "{customer}{order}"),
    ),
    "collected": _t(
        ("Topshirishda olindi: {amount}", "Получено при выдаче: {amount}", "Collected on handover: {amount}"),
        (
            "{customer}{order} — tasdiqlang",
            "{customer}{order} — подтвердите",
            "{customer}{order} — please confirm",
        ),
    ),
    "chat": _t(
        ("Mijozdan xabar: {number}", "Сообщение от клиента: {number}", "Customer message: {number}"),
        ("{customer}: {text}", "{customer}: {text}", "{customer}: {text}"),
    ),
}
