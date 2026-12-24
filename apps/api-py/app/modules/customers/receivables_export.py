"""Debitorlik hisoboti Excel'da: mijoz, telefon, qarz (eng kattasi birinchi) va jami."""

import io
from typing import Any

from openpyxl import Workbook
from openpyxl.styles import Font

HEADERS = ("Mijoz", "Kompaniya", "Telefon", "Qarz, so'm")


def _phone(p: str) -> str:
    """+998901234567 → +998 90 123 45 67 (boshqa ko'rinish o'zgarmaydi)"""
    if len(p) == 13 and p.startswith("+998"):
        return f"{p[:4]} {p[4:6]} {p[6:9]} {p[9:11]} {p[11:]}"
    return p


def receivables_xlsx(report: dict[str, Any]) -> bytes:
    wb = Workbook()
    sheet = wb.active
    assert sheet is not None
    sheet.title = "Debitorlik"
    sheet.append(HEADERS)
    for r in report["customers"]:
        sheet.append((r["full_name"] or "", r["company_name"] or "", _phone(r["phone"]), int(r["balance"])))
    sheet.append(())
    sheet.append(("Jami", "", "", report["totalReceivable"]))
    for col, width in zip("ABCD", (32, 32, 20, 18), strict=True):
        sheet.column_dimensions[col].width = width
    for cell in (*sheet[1], *sheet[sheet.max_row]):
        cell.font = Font(bold=True)
    for (cell,) in sheet.iter_rows(min_row=2, min_col=4, max_col=4):
        cell.number_format = "#,##0"
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
