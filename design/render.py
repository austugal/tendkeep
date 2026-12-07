"""Regenerate the original TendKeep README and in-app diagrams. Standard library only."""
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAPER = '#f6f0e2'
INK = '#202d29'
GREEN = '#c9d6bd'
PEACH = '#ecc4a9'
BLUE = '#c9d7dd'
SIGNAL = '#a13f2e'

# Hand-drawn product silhouettes: charger and lead, hinge, projector case.
DRAWINGS = (
    '<path d="M37 67c-17 1-24 13-24 23 0 11 8 19 20 19h70c9 0 16-6 16-14S112 82 104 82H85" fill="none"/><rect x="36" y="46" width="48" height="43" rx="8"/><path d="M84 55h14m-14 17h14M49 57h22m-22 8h14" fill="none"/>',
    '<path d="M19 48h43v55H19zM63 48h43v55H63z"/><path d="M62 43v65m-5-53h11m-11 13h11m-11 13h11m-11 13h11" fill="none"/><circle cx="32" cy="61" r="3"/><circle cx="32" cy="90" r="3"/><circle cx="93" cy="61" r="3"/><circle cx="93" cy="90" r="3"/>',
    '<path d="M46 57V45a5 5 0 0 1 5-5h28a5 5 0 0 1 5 5v12" fill="none"/><rect x="14" y="57" width="102" height="46" rx="7"/><path d="M14 74h102M36 67v15m56-15v15m-38 8h22" fill="none"/>',
)
STRINGS = {
'en': ('THE HANDOVER EDITION', 'Nothing gets left behind.', 'One record, one responsible team, one next step.',
       ('FOUND PROPERTY', 'Black USB-C charger', 'Reception · bin B04', 'Verify the claim'),
       ('MAINTENANCE', 'Loose door hinge', 'Engineering · room A', 'Check the repair'),
       ('EQUIPMENT LOAN', 'Projector kit', 'Events · return counter', 'Check the contents'),
       ('LOG IT', 'HAND IT OVER', 'CLOSE THE LOOP'), 'Staff confirm the outcome.'),
'es': ('CUADERNO DE RELEVO', 'Nada queda en el aire.', 'Un registro, un equipo responsable y un siguiente paso.',
       ('OBJETOS ENCONTRADOS', 'Cargador USB-C negro', 'Recepción · caja B04', 'Verificar la reclamación'),
       ('MANTENIMIENTO', 'Bisagra suelta', 'Mantenimiento · sala', 'Revisar la reparación'),
       ('PRÉSTAMO DE EQUIPO', 'Kit de proyector', 'Eventos · devoluciones', 'Comprobar el contenido'),
       ('REGISTRAR', 'PASAR EL RELEVO', 'CERRAR EL CASO'), 'El personal confirma el resultado.'),
'pt-PT': ('CADERNO DE PASSAGEM DE TURNO', 'Nada fica esquecido.', 'Um registo, uma equipa responsável e um próximo passo.',
       ('OBJETOS ENCONTRADOS', 'Carregador USB-C preto', 'Receção · caixa B04', 'Verificar o pedido'),
       ('MANUTENÇÃO', 'Dobradiça solta', 'Manutenção · sala', 'Verificar a reparação'),
       ('EMPRÉSTIMO DE EQUIPAMENTO', 'Kit de projetor', 'Eventos · devoluções', 'Verificar o conteúdo'),
       ('REGISTAR', 'PASSAR O TURNO', 'ENCERRAR'), 'A equipa confirma o resultado.'),
}

def illustration(i):
    return '<svg viewBox="0 0 130 130" aria-hidden="true" focusable="false"><path class="tour-guides" d="M9 35H121M9 112H121M10 28v91m110-91v91" fill="none"/><g class="tour-object">'+DRAWINGS[i]+'</g></svg>'

def svg(strings, lang):
    edition, title, lead, *rest = strings
    cases, stages, guard = rest[:3], rest[3], rest[4]
    def t(x, y, string, cls=''):
        return f'<text x="{x}" y="{y}" class="{cls}">{escape(string)}</text>'
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" xml:lang="{lang}" viewBox="0 0 1140 540" role="img" aria-labelledby="title description">',
           f'<title id="title">TendKeep · {escape(title)}</title><desc id="description">{escape(lead)} {escape(guard)}</desc>',
           f'''<style>
text{{fill:{INK};font:17px system-ui,sans-serif}} .micro{{font:700 13px ui-monospace,monospace;letter-spacing:1.2px}} .wordmark{{font:bold 23px system-ui,sans-serif;letter-spacing:-.7px}}
.hero{{font:bold 61px Georgia,serif;letter-spacing:-1.7px}} .name{{font:700 22px system-ui,sans-serif;letter-spacing:-.45px}}
.next{{font:700 15px system-ui,sans-serif}} .muted{{fill:#48564d}} .accent{{fill:{SIGNAL}}}
.signal{{stroke-dasharray:13 452;animation:pass 4.8s linear infinite}} @keyframes pass{{to{{stroke-dashoffset:-465}}}}
#still:target~.signal{{animation:none;display:none}}
@media(prefers-reduced-motion:reduce){{.signal{{animation:none;display:none}}}}
</style>
<rect id="still" width="1140" height="540" fill="{PAPER}"/>
<path d="M52 77H1088M52 478H1088" stroke="{INK}" stroke-width="1"/>
<path d="M52 18v12m-6-6h12m1030-6v12m-6-6h12" stroke="#887d68"/>
<rect x="52" y="45" width="11" height="11" rx="2" fill="{SIGNAL}"/>
{t(72,59,'TendKeep','wordmark')}
{t(786,57,edition,'micro')}
{t(50,148,title,'hero')}
{t(53,187,lead,'muted')}''']
    for i, (kind, name, location, action) in enumerate(cases):
        x=52+i*351
        color=(GREEN,PEACH,BLUE)[i]
        out.append(f'''<g transform="translate({x} 223)">
<rect width="334" height="208" rx="3" fill="{color}" stroke="{INK}" stroke-width="1"/>
<path d="M19 46h296m-296 117h296" stroke="{INK}" opacity=".36"/>
{t(19,31,kind,'micro')}{t(294,31,f'0{i+1}','micro muted')}
{t(19,80,name,'name')}{t(19,110,location,'muted')}
<g transform="translate(230 74) scale(.68)" stroke="{INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="{PAPER}">
<path d="M8 32h113M8 112h113" stroke-dasharray="2 4" opacity=".4" fill="none"/>{DRAWINGS[i]}</g>
<path d="M19 183h12m-5-5 5 5-5 5" fill="none" stroke="{INK}" stroke-linecap="round" stroke-width="1.5"/>
{t(41,189,action,'next')}
</g>''')
    for i,s in enumerate(stages):
        out.append(t(52+i*220,460,f'0{i+1}  {s}','micro'))
    out.append(f'''<path d="M54 478H508" class="signal" stroke="{SIGNAL}" stroke-width="4" fill="none"/>
<circle cx="59" cy="509" r="4" fill="{SIGNAL}"/>{t(73,515,guard,'muted')}
<text x="1088" y="514" text-anchor="end" class="micro accent">{escape({"en":"FIELD NOTES","es":"NOTAS DE CAMPO","pt-PT":"NOTAS DE CAMPO"}[lang])} / TK</text>
</svg>''')
    return '\n'.join(out)+'\n'

if __name__ == '__main__':
    for lang, suffix in (('en',''),('es','-es'),('pt-PT','-pt')):
        (ROOT / f'tendkeep-overview{suffix}.svg').write_text(svg(STRINGS[lang],lang))
