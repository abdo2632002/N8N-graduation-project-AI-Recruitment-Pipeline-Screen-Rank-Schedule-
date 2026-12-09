# -*- coding: utf-8 -*-
"""Generate a small, valid one-page PDF CV for the demo (fictional data)."""
from pathlib import Path

out = Path(r"D:\front end smart hire\frontend\demo-cv-layla-hassan.pdf")

lines = [
    ("Helvetica-Bold", 18, "Layla Hassan"),
    ("Helvetica", 11, "Data Analyst  |  Cairo, Egypt"),
    ("Helvetica", 10, "layla.hassan.demo@example.test  |  +20 100 123 4567"),
    ("", 8, ""),
    ("Helvetica-Bold", 12, "Professional Summary"),
    ("Helvetica", 10, "Data analyst with 5 years of experience turning raw data into"),
    ("Helvetica", 10, "decision-ready dashboards. Strong in SQL, Python, and Power BI."),
    ("", 8, ""),
    ("Helvetica-Bold", 12, "Skills"),
    ("Helvetica", 10, "SQL, PostgreSQL, Python (pandas), Power BI, Excel, ETL, A/B testing"),
    ("", 8, ""),
    ("Helvetica-Bold", 12, "Experience"),
    ("Helvetica-Bold", 10, "Senior Data Analyst - Nile Retail Group (2022 - Present)"),
    ("Helvetica", 10, "Built executive Power BI dashboards and automated ETL pipelines."),
    ("Helvetica", 10, "Reduced reporting time by 40% and improved KPI accuracy."),
    ("", 6, ""),
    ("Helvetica-Bold", 10, "Data Analyst - Delta Logistics (2020 - 2022)"),
    ("Helvetica", 10, "Analyzed delivery performance and built forecasting models in Python."),
    ("", 8, ""),
    ("Helvetica-Bold", 12, "Education"),
    ("Helvetica", 10, "BSc Computer Science, Cairo University, 2019"),
]

def esc(s):
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

content_lines = []
y = 760
for font, size, text in lines:
    if text:
        content_lines.append(f"BT /{ 'F2' if font.endswith('Bold') else 'F1' } {size} Tf 72 {y} Td ({esc(text)}) Tj ET")
    y -= max(size + 6, 16)

stream = "\n".join(content_lines).encode("latin-1", "replace")

objects = []
objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
objects.append(b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
objects.append(b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>")
objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
objects.append(b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream")

pdf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
offsets = [0]
for i, obj in enumerate(objects, start=1):
    offsets.append(len(pdf))
    pdf += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"

xref_pos = len(pdf)
pdf += f"xref\n0 {len(objects)+1}\n".encode()
pdf += b"0000000000 65535 f \n"
for off in offsets[1:]:
    pdf += f"{off:010d} 00000 n \n".encode()
pdf += f"trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode()

out.write_bytes(pdf)
print("WROTE", out, "bytes", len(pdf), "magic", pdf[:4])
