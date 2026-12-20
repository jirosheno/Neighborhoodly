"""Create the small, dependency-free Community Rules handout."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root / 'Rules' / 'community-rules.pdf'
out.parent.mkdir(exist_ok=True)
lines = [
    ('Neighborhoodly Community Rules', 20),
    ('Version 1.0 | Academic demonstration project', 10),
    ('', 10),
    ('1. Treat neighbors with respect. Disagree with ideas without attacking people.', 11),
    ('2. Harassment, threats, intimidation, and hate speech are not allowed.', 11),
    ('3. Do not spam, advertise repeatedly, or disrupt useful local discussion.', 11),
    ('4. Submit honest reports. Do not knowingly make false or misleading complaints.', 11),
    ('5. Never post private personal information, contact details, or identifying records.', 11),
    ('6. Do not share illegal content or content that encourages harm.', 11),
    ('7. Only share images you have permission to use. Avoid exposing people without consent.', 11),
    ('8. Moderators may remove content that breaks these rules. Serious or repeated', 11),
    ('   violations may result in account suspension or removal from the service.', 11),
    ('', 10),
    ('Neighborhoodly is a university project. Demonstration reports are fictional.', 10),
]
stream = ['BT', '50 790 Td']
for text, size in lines:
    if not text:
        stream.append('0 -18 Td')
        continue
    safe = text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
    stream.extend([f'/F1 {size} Tf', f'({safe}) Tj', '0 -25 Td'])
stream.append('ET')
content = '\n'.join(stream).encode('latin-1')
objects = [
    b'<< /Type /Catalog /Pages 2 0 R >>',
    b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    b'<< /Length ' + str(len(content)).encode() + b' >>\nstream\n' + content + b'\nendstream',
]
pdf = bytearray(b'%PDF-1.4\n')
offsets = [0]
for i, obj in enumerate(objects, 1):
    offsets.append(len(pdf))
    pdf.extend(f'{i} 0 obj\n'.encode() + obj + b'\nendobj\n')
xref = len(pdf)
pdf.extend(f'xref\n0 {len(objects)+1}\n0000000000 65535 f \n'.encode())
for off in offsets[1:]:
    pdf.extend(f'{off:010d} 00000 n \n'.encode())
pdf.extend(f'trailer\n<< /Size {len(objects)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
out.write_bytes(pdf)
print(out)
