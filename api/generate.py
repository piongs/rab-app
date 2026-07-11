# -*- coding: utf-8 -*-
import json
import io
import base64
from datetime import datetime
from http.server import BaseHTTPRequestHandler

from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, Border, Side, PatternFill
from openpyxl.utils import get_column_letter

HEADER_TITLE = (
    "RENCANA ANGGARAN BIAYA (RAB) HARIAN BAHAN BAKU\n"
    "SPPG LEBAK CIGEMBLONG PEUCANGPARI\n"
    "YAYASAN AMANAH PERMAS AGUNG"
)

THIN = Side(style="thin", color="B0B0B0")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
FILL_HEADER = PatternFill("solid", fgColor="1F6F54")
FILL_TOTAL = PatternFill("solid", fgColor="EAF3EF")
FONT_TITLE = Font(bold=True, size=13, color="1F3D33")
FONT_SUB = Font(bold=True, size=10, color="1F3D33")
FONT_HEADER = Font(bold=True, size=10, color="FFFFFF")
FONT_BOLD = Font(bold=True, size=10)
RP_FMT = '#,##0'

DAY_NAMES_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


def rp(v):
    try:
        return int(round(float(v)))
    except Exception:
        return 0


def write_section(ws, start_row, title, tanggal_label, menu_list, items, anggaran_tersedia,
                   porsi_kecil, porsi_besar):
    r = start_row
    ws.cell(r, 1, f"Hari/Tanggal : {tanggal_label}").font = FONT_SUB
    r += 1
    ws.cell(r, 1, title).font = FONT_SUB
    r += 1
    ws.cell(r, 1, "Menu :").font = FONT_BOLD
    r += 1
    for i, m in enumerate(menu_list, start=1):
        ws.cell(r, 2, f"{i}. {m}")
        r += 1
    r += 1

    header_row = r
    headers = ["NO", "URAIAN", "QTY", "SATUAN", "HARGA SATUAN", "JUMLAH"]
    for c, h in enumerate(headers, start=1):
        cell = ws.cell(header_row, c, h)
        cell.font = FONT_HEADER
        cell.fill = FILL_HEADER
        cell.alignment = Alignment(horizontal="center")
        cell.border = BORDER
    r += 1

    total_jumlah = 0
    for i, it in enumerate(items, start=1):
        qty = float(it.get("qty") or 0)
        harga = rp(it.get("harga") or 0)
        jumlah = round(qty * harga)
        total_jumlah += jumlah
        row_vals = [i, it.get("nama", ""), qty, it.get("satuan", ""), harga, jumlah]
        for c, v in enumerate(row_vals, start=1):
            cell = ws.cell(r, c, v)
            cell.border = BORDER
            if c in (5, 6):
                cell.number_format = RP_FMT
        r += 1

    # JUMLAH
    ws.cell(r, 1, "JUMLAH").font = FONT_BOLD
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    c = ws.cell(r, 6, total_jumlah)
    c.font = FONT_BOLD
    c.number_format = RP_FMT
    c.fill = FILL_TOTAL
    r += 1

    # ANGGARAN TERSEDIA
    ws.cell(r, 1, "ANGGARAN TERSEDIA")
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    c = ws.cell(r, 6, rp(anggaran_tersedia))
    c.number_format = RP_FMT
    r += 1

    # SISA
    sisa = rp(anggaran_tersedia) - total_jumlah
    ws.cell(r, 1, "SISA").font = FONT_BOLD
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    c = ws.cell(r, 6, sisa)
    c.font = FONT_BOLD
    c.number_format = RP_FMT
    c.font = Font(bold=True, color="C0392B" if sisa < 0 else "1F6F54")
    r += 2

    # JENIS PORSI
    ws.cell(r, 1, "JENIS PORSI").font = FONT_HEADER
    ws.cell(r, 1).fill = FILL_HEADER
    ws.cell(r, 4, "JUMLAH").font = FONT_HEADER
    ws.cell(r, 4).fill = FILL_HEADER
    ws.cell(r, 5, "HARGA").font = FONT_HEADER
    ws.cell(r, 5).fill = FILL_HEADER
    ws.cell(r, 6, "TOTAL PERHARI").font = FONT_HEADER
    ws.cell(r, 6).fill = FILL_HEADER
    for c in range(1, 7):
        ws.cell(r, c).border = BORDER
    r += 1

    pk_jumlah = int(porsi_kecil.get("jumlah") or 0)
    pk_harga = rp(porsi_kecil.get("harga") or 0)
    pb_jumlah = int(porsi_besar.get("jumlah") or 0)
    pb_harga = rp(porsi_besar.get("harga") or 0)

    ws.cell(r, 1, "Porsi Kecil")
    ws.cell(r, 4, pk_jumlah)
    ws.cell(r, 5, pk_harga).number_format = RP_FMT
    ws.cell(r, 6, pk_jumlah * pk_harga).number_format = RP_FMT
    for c in range(1, 7):
        ws.cell(r, c).border = BORDER
    r += 1

    ws.cell(r, 1, "Porsi Besar")
    ws.cell(r, 4, pb_jumlah)
    ws.cell(r, 5, pb_harga).number_format = RP_FMT
    ws.cell(r, 6, pb_jumlah * pb_harga).number_format = RP_FMT
    for c in range(1, 7):
        ws.cell(r, c).border = BORDER
    r += 1

    total_porsi_rp = pk_jumlah * pk_harga + pb_jumlah * pb_harga
    ws.cell(r, 1, "TOTAL").font = FONT_BOLD
    ws.cell(r, 4, pk_jumlah + pb_jumlah).font = FONT_BOLD
    ws.cell(r, 6, total_porsi_rp).font = FONT_BOLD
    ws.cell(r, 6).number_format = RP_FMT
    for c in range(1, 7):
        ws.cell(r, c).border = BORDER
        ws.cell(r, c).fill = FILL_TOTAL
    r += 2

    return r, total_jumlah, rp(anggaran_tersedia), sisa


def build_day_sheet(wb, day):
    hari = day.get("hari") or ""
    tanggal_raw = day.get("tanggal") or ""
    try:
        dt = datetime.fromisoformat(tanggal_raw)
        sheet_name = dt.strftime("%d %B").upper()
        tanggal_label_p = f"{hari}, {dt.strftime('%d %B %Y')}"
    except Exception:
        dt = None
        sheet_name = (hari or "SHEET")[:28]
        tanggal_label_p = f"{hari}, {tanggal_raw}"

    # ensure unique sheet name
    base_name = sheet_name
    idx = 1
    while sheet_name in wb.sheetnames:
        idx += 1
        sheet_name = f"{base_name} ({idx})"

    ws = wb.create_sheet(sheet_name)
    ws.sheet_view.showGridLines = False
    widths = [5, 30, 10, 10, 16, 16]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    ws.merge_cells("A1:F3")
    title_cell = ws.cell(1, 1, HEADER_TITLE)
    title_cell.font = FONT_TITLE
    title_cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 55

    r = 5
    peserta = day.get("peserta") or {}
    r, jml_p, ang_p, sisa_p = write_section(
        ws, r, "Rencana Anggaran Biaya Untuk Peserta Didik",
        tanggal_label_p,
        peserta.get("menu", []), peserta.get("items", []),
        peserta.get("anggaran_tersedia", 0),
        peserta.get("porsi_kecil", {}), peserta.get("porsi_besar", {}),
    )

    non_peserta = day.get("non_peserta")
    jml_n = ang_n = sisa_n = 0
    if non_peserta and (non_peserta.get("items") or non_peserta.get("menu")):
        r, jml_n, ang_n, sisa_n = write_section(
            ws, r, "Rencana Anggaran Biaya Untuk Non Peserta Didik (Busui, Bumil dan Balita)",
            tanggal_label_p,
            non_peserta.get("menu", []), non_peserta.get("items", []),
            non_peserta.get("anggaran_tersedia", 0),
            non_peserta.get("porsi_kecil", {}), non_peserta.get("porsi_besar", {}),
        )

    total_anggaran = ang_p + ang_n
    total_realisasi = jml_p + jml_n
    total_sisa = sisa_p + sisa_n
    return {
        "sheet_name": sheet_name,
        "hari": hari,
        "tanggal": tanggal_raw,
        "anggaran": total_anggaran,
        "realisasi": total_realisasi,
        "sisa": total_sisa,
    }


def build_rekap_sheet(wb, summaries):
    ws = wb.create_sheet("REKAP", 0)
    ws.sheet_view.showGridLines = False
    widths = [5, 16, 18, 18, 16]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    ws.merge_cells("A1:E1")
    c = ws.cell(1, 1, "REKAP ANGGARAN BIAYA BAHAN BAKU")
    c.font = FONT_TITLE
    c.alignment = Alignment(horizontal="center")

    tanggals = [s["tanggal"] for s in summaries if s["tanggal"]]
    if tanggals:
        try:
            d0 = datetime.fromisoformat(min(tanggals)).strftime("%d %B")
            d1 = datetime.fromisoformat(max(tanggals)).strftime("%d %B %Y")
            ws.merge_cells("A2:E2")
            c2 = ws.cell(2, 1, f"PER TANGGAL {d0} - {d1}")
            c2.font = FONT_SUB
            c2.alignment = Alignment(horizontal="center")
        except Exception:
            pass

    r = 4
    headers = ["NO", "TANGGAL", "ANGGARAN", "TER REALISASI", "SISA"]
    for cIdx, h in enumerate(headers, start=1):
        cell = ws.cell(r, cIdx, h)
        cell.font = FONT_HEADER
        cell.fill = FILL_HEADER
        cell.alignment = Alignment(horizontal="center")
        cell.border = BORDER
    r += 1

    total_ang = total_real = total_sisa = 0
    for i, s in enumerate(summaries, start=1):
        try:
            tgl_disp = datetime.fromisoformat(s["tanggal"])
        except Exception:
            tgl_disp = s["tanggal"]
        vals = [i, tgl_disp, s["anggaran"], s["realisasi"], s["sisa"]]
        for cIdx, v in enumerate(vals, start=1):
            cell = ws.cell(r, cIdx, v)
            cell.border = BORDER
            if cIdx == 2 and not isinstance(v, str):
                cell.number_format = "DD MMMM YYYY"
            if cIdx in (3, 4, 5):
                cell.number_format = RP_FMT
        total_ang += s["anggaran"]
        total_real += s["realisasi"]
        total_sisa += s["sisa"]
        r += 1

    ws.cell(r, 1, "JUMLAH").font = FONT_BOLD
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
    for cIdx, v in zip((3, 4, 5), (total_ang, total_real, total_sisa)):
        cell = ws.cell(r, cIdx, v)
        cell.font = FONT_BOLD
        cell.number_format = RP_FMT
        cell.fill = FILL_TOTAL


class handler(BaseHTTPRequestHandler):
    def _send_json_error(self, code, message):
        body = json.dumps({"error": message}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            raw = self.rfile.read(length) if length else b"{}"
            payload = json.loads(raw.decode("utf-8"))
        except Exception as e:
            return self._send_json_error(400, f"Payload tidak valid: {e}")

        days = payload.get("days") or []
        if not days:
            return self._send_json_error(400, "Tidak ada data hari untuk diekspor.")

        try:
            wb = Workbook()
            wb.remove(wb.active)

            summaries = []
            for day in days:
                summaries.append(build_day_sheet(wb, day))

            if len(summaries) > 1:
                build_rekap_sheet(wb, summaries)

            buf = io.BytesIO()
            wb.save(buf)
            buf.seek(0)
            content = buf.read()
        except Exception as e:
            return self._send_json_error(500, f"Gagal membuat file Excel: {e}")

        filename = payload.get("filename") or "RAB_EXPORT.xlsx"

        self.send_response(200)
        self.send_header(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(content)
