"use strict";
(() => {
const pairs = `Language|Idioma|Idioma
Found items. Open repairs. Borrowed gear. Taken care of.|Objetos encontrados. Reparaciones pendientes. Material prestado. Todo bajo control.|Objetos encontrados. Reparações pendentes. Material emprestado. Tudo tratado.
Find the customer’s charger. Follow up the open repair. Get the loan kit back. Give every item or issue a location, a responsible team, and a next step.|Encuentra el cargador, sigue la reparación pendiente y recupera el equipo prestado. Deja claros la ubicación, el equipo responsable y el siguiente paso.|Encontra o carregador, acompanha a reparação pendente e recupera o equipamento emprestado. Regista a localização, a equipa responsável e o próximo passo.
● One shared browser · no cloud account|● Un navegador compartido · sin cuenta en la nube|● Um navegador partilhado · sem conta na nuvem
Try a sample handover|Probar un relevo de ejemplo|Experimentar uma passagem de turno
Operations desk|Mesa de operaciones|Balcão de operações
Where it fits|Dónde encaja|Onde se aplica
How it works|Cómo funciona|Como funciona
Log it|Registra|Regista
Choose an item, a repair or a loan. Say where it is.|Elige un objeto, una reparación o un préstamo. Indica dónde está.|Escolhe um objeto, uma reparação ou um empréstimo. Indica onde está.
Hand it over|Pasa el relevo|Passa ao turno seguinte
Give the next shift a responsible team and a next step.|Deja claro quién se encarga y qué toca hacer.|Deixa claro quem fica responsável e o que falta fazer.
Close the loop|Cierra el registro|Fecha o registo
Check what happened before recording a return or resolution.|Comprueba qué ha pasado antes de registrar una devolución o resolución.|Confirma o que aconteceu antes de registar uma devolução ou resolução.
ACTIVE|ACTIVOS|ATIVOS
DUE / OVERDUE|VENCIDOS / EN RETRASO|A VENCER / EM ATRASO
RESOLVED|RESUELTOS|RESOLVIDOS
01 / CAPTURE|01 / REGISTRO|01 / REGISTO
New record|Nuevo registro|Novo registo
Workflow|Flujo de trabajo|Tipo de registo
Found item|Objeto encontrado|Objeto encontrado
Lost property|Objetos perdidos|Objetos perdidos
Lost-item inquiry|Consulta sobre un objeto perdido|Pedido de procura
Maintenance|Mantenimiento|Manutenção
Equipment loan|Préstamo de equipo|Empréstimo de equipamento
Restricted item: no photo or identifying details|Objeto restringido: sin foto ni datos identificativos|Objeto restrito: sem foto nem dados identificativos
Short description|Descripción breve|Descrição breve
Search details|Detalles para la búsqueda|Detalhes para a pesquisa
optional|opcional|opcional
Storage location|Lugar de almacenamiento|Local de armazenamento
Last known location|Última ubicación conocida|Última localização conhecida
Work location|Lugar de la reparación|Local da reparação
Storage or checkout location|Lugar de almacenaje o recogida|Local de armazenamento ou levantamento
Responsible team|Equipo responsable|Equipa responsável
Next action|Siguiente paso|Próximo passo
Follow-up due|Fecha y hora de seguimiento|Data e hora de seguimento
Queue report|Informe de la cola|Relatório da fila
TendKeep queue report|Informe de la cola de TendKeep|Relatório da fila TendKeep
The report covers this filtered view. It excludes photos, searchable descriptions and customer details.|El informe se limita a esta vista filtrada. Excluye fotos, descripciones de búsqueda y datos de clientes.|O relatório abrange apenas esta vista filtrada. Não inclui fotografias, descrições de pesquisa nem dados de clientes.
Download format|Formato de descarga|Formato de transferência
Download report|Descargar informe|Descarregar relatório
Close report|Cerrar informe|Fechar relatório
shown|mostrados|visíveis
active|activos|ativos
overdue|vencidos|em atraso
The report could not be downloaded.|No se pudo descargar el informe.|Não foi possível descarregar o relatório.
Compare with reference items|Comparar con objetos de referencia|Comparar com objetos de referência
Use approved product photos, not photos of customers or identity documents. Reference photos are not kept. The catalogue only stores labels and image fingerprints on this browser.|Usa fotos de productos autorizadas, nunca de clientes ni de documentos de identidad. Las fotos no se guardan. El catálogo solo guarda etiquetas y huellas visuales en este navegador.|Usa fotografias de produtos autorizadas, não de clientes nem de documentos de identificação. As fotografias não são guardadas. O catálogo guarda apenas etiquetas e assinaturas visuais neste navegador.
Reference label|Etiqueta de referencia|Etiqueta de referência
Reference photo|Foto de referencia|Fotografia de referência
Example: blue umbrella|Ejemplo: paraguas azul|Exemplo: guarda-chuva azul
Add reference|Añadir referencia|Adicionar referência
Find look-alikes|Buscar similares|Procurar semelhantes
Manage reference items|Administrar referencias|Gerir referências
Remove reference|Quitar referencia|Remover referência
Add a reference label and a JPEG, PNG or WebP under 8 MB.|Añade un nombre y un JPEG, PNG o WebP de menos de 8 MB.|Adiciona um nome e um JPEG, PNG ou WebP com menos de 8 MB.
Image comparison in progress…|Comparando imágenes…|A comparar imagens…
Reference saved on this browser.|Referencia guardada en este navegador.|Referência guardada neste navegador.
This browser could not save the reference.|Este navegador no pudo guardar la referencia.|Este navegador não conseguiu guardar a referência.
Add at least two reference items to compare.|Añade al menos dos referencias para comparar.|Adiciona pelo menos duas referências para comparar.
Load a clear item photo first.|Carga primero una foto nítida del objeto.|Carrega primeiro uma fotografia nítida do objeto.
No useful visual match. Use a label or describe the item yourself.|No se encontró una similitud útil. Lee la etiqueta o describe el objeto.|Não foi encontrada uma semelhança útil. Lê a etiqueta ou descreve o objeto.
Possible look-alikes only. Confirm the item by other details.|Solo posibles objetos parecidos. Confirma el objeto con otros detalles.|Apenas objetos possivelmente semelhantes. Confirma o objeto com outros detalhes.
Use as a look-alike tag|Usar como etiqueta de similitud|Usar como etiqueta de semelhança
Look-alike tag added, not a confirmed identity.|Etiqueta de similitud añadida, no identificación confirmada.|Etiqueta de semelhança adicionada, sem identificação confirmada.
Image comparison unavailable. You can still log the item manually.|Comparación no disponible. Puedes registrar el objeto manualmente.|Comparação indisponível. Podes registar o objeto manualmente.
The reference catalogue has reached its limit.|Se ha alcanzado el límite del catálogo de referencias.|O catálogo de referências atingiu o limite.
Item category|Categoría del objeto|Categoria do objeto
Not specified|Sin especificar|Não especificada
All item categories|Todas las categorías|Todas as categorias
Phones|Teléfonos|Telemóveis
Clothing|Ropa|Vestuário
Wallets and purses|Carteras y monederos|Carteiras e porta-moedas
Identity documents|Documentos de identidad|Documentos de identificação
Chargers and cables|Cargadores y cables|Carregadores e cabos
Glasses and sunglasses|Gafas y gafas de sol|Óculos e óculos de sol
Keys|Llaves|Chaves
Bags and luggage|Bolsos y equipaje|Malas e bagagem
Other electronics|Otros dispositivos electrónicos|Outros dispositivos eletrónicos
Other items|Otros objetos|Outros objetos
Restricted identity document|Documento de identidad restringido|Documento de identificação restrito
Follow the approved identity-document procedure.|Sigue el procedimiento aprobado para documentos de identidad.|Segue o procedimento aprovado para documentos de identificação.
Do not log or photograph identity documents here. Follow your organisation’s existing procedure.|No registres ni fotografíes documentos de identidad aquí. Sigue el procedimiento de tu organización.|Não registes nem fotografes documentos de identificação aqui. Segue o procedimento da tua organização.
Identity documents cannot be logged in TendKeep.|No se pueden registrar documentos de identidad en TendKeep.|Não é possível registar documentos de identificação no TendKeep.
Live suggestions|Sugerencias en directo|Sugestões em direto
Live possibilities:|Posibles objetos:|Objetos possíveis:
No useful live suggestion yet.|Aún no hay una sugerencia útil.|Ainda não há uma sugestão útil.
Live suggestions unavailable. You can still take a photo.|Sugerencias en directo no disponibles. Aún puedes hacer una foto.|Sugestões em direto indisponíveis. Ainda podes tirar uma fotografia.
Starting live suggestions on this device…|Iniciando las sugerencias en este dispositivo…|A iniciar sugestões neste dispositivo…
Google Lens instructions|Instrucciones de Google Lens|Instruções do Google Lens
tie|corbata|gravata
keyboard|teclado|teclado
mouse|ratón|rato
remote|mando a distancia|comando
sports ball|pelota|bola
teddy bear|oso de peluche|urso de peluche
scissors|tijeras|tesoura
toothbrush|cepillo de dientes|escova de dentes
Use camera|Usar cámara|Usar a câmara
Take photo with device camera|Hacer foto con la cámara del dispositivo|Tirar fotografia com a câmara do dispositivo
Camera preview|Vista previa de la cámara|Pré-visualização da câmara
Capture photo|Hacer foto|Tirar fotografia
Close camera|Cerrar cámara|Fechar a câmara
The visible text suggests an item category. Check it before saving.|El texto visible sugiere una categoría. Revísala antes de guardar.|O texto visível sugere uma categoria de objeto. Confirma-a antes de guardar.
Use suggested item category|Usar categoría sugerida|Usar categoria sugerida
Category added. Review the record and save it.|Categoría añadida. Revisa y guarda el registro.|Categoria adicionada. Revê e guarda o registo.
Your existing category was kept.|Se ha mantenido tu categoría actual.|Foi mantida a categoria que já tinhas escolhido.
Use confirmed model tag|Usar el modelo confirmado|Usar o modelo confirmado
Aim at the printed model name or number. Keep serial numbers, IMEI and customer details out of the frame.|Apunta al nombre o número de modelo impreso. Deja fuera los números de serie, el IMEI y los datos de clientes.|Aponta ao nome ou número de modelo impresso. Deixa fora os números de série, o IMEI e os dados de clientes.
Open shared queue|Abrir cola compartida|Abrir fila partilhada
Review in shared queue|Revisar en la cola compartida|Rever na fila partilhada
Open the shared queue to work with the team.|Abre la cola compartida para trabajar con el equipo.|Abre a fila partilhada para trabalhares com a equipa.
Add a short description first.|Añade primero una descripción breve.|Adiciona primeiro uma descrição curta.
The browser could not prepare a shared draft.|El navegador no pudo preparar el borrador compartido.|O navegador não conseguiu preparar o rascunho partilhado.
Camera photo format not supported. Choose a JPEG, PNG or WebP under 8 MB.|Formato no compatible. Elige un JPEG, PNG o WebP de menos de 8 MB.|Formato não suportado. Escolhe um JPEG, PNG ou WebP com menos de 8 MB.
Photo captured. Checking visible labels.|Foto hecha. Comprobando las etiquetas visibles.|Fotografia tirada. A verificar as etiquetas visíveis.
Camera transfer unavailable. Save the photo and choose it with the file picker.|No se pudo transferir la foto. Guárdala y selecciónala como archivo.|Não foi possível transferir a fotografia. Guarda-a e seleciona-a como ficheiro.
Live camera unavailable. Use the device camera picker or choose a saved photo.|La cámara en directo no está disponible. Usa la cámara del dispositivo o elige una foto guardada.|A câmara em direto não está disponível. Usa a câmara do dispositivo ou escolhe uma fotografia guardada.
Allow camera access to take a photo.|Permite el acceso a la cámara para hacer una foto.|Autoriza o acesso à câmara para tirar uma fotografia.
Frame the visible model label. Keep serial and IMEI numbers out of view.|Encuadra la etiqueta del modelo. Deja fuera el número de serie y el IMEI.|Enquadra a etiqueta do modelo. Deixa fora o número de série e o IMEI.
Camera permission denied or unavailable. Use the device camera picker or a saved photo.|No hay acceso a la cámara. Usa la cámara del dispositivo o una foto guardada.|Sem acesso à câmara. Usa a câmara do dispositivo ou uma fotografia guardada.
The camera could not capture a photo.|No se pudo hacer la foto.|Não foi possível tirar a fotografia.
Camera closed.|Cámara cerrada.|Câmara fechada.
Reading visible model text locally…|Leyendo el texto visible del modelo en el dispositivo…|A ler o texto visível do modelo no dispositivo…
Visible model code suggests:|El código de modelo visible sugiere:|O código de modelo visível sugere:
Visible label suggests:|La etiqueta visible sugiere:|A etiqueta visível sugere:
Confirm the exact model before saving.|Confirma el modelo exacto antes de guardar.|Confirma o modelo exato antes de guardar.
Several model names were visible. Confirm manually.|Se ven varios modelos. Confírmalo manualmente.|São visíveis vários modelos. Confirma manualmente.
No reliable exact model. Try a clear photo of the model-name screen or type it manually.|No se pudo identificar el modelo exacto. Prueba con una foto nítida de la pantalla del modelo o escríbelo tú.|Não foi possível identificar o modelo exato. Experimenta uma fotografia nítida do ecrã do modelo ou escreve-o manualmente.
Local model reading unavailable. You can enter the model manually.|La lectura local no está disponible. Puedes escribir el modelo.|A leitura local não está disponível. Podes escrever o modelo.
Not enough room in Search details. Remove a tag or enter the model manually.|No hay espacio en los detalles de búsqueda. Quita una etiqueta o escribe el modelo.|Não há espaço nos detalhes de pesquisa. Remove uma etiqueta ou escreve o modelo.
Model tag added. Review the record and save it.|Modelo añadido. Revisa y guarda el registro.|Modelo adicionado. Revê e guarda o registo.
Item photo|Foto del objeto|Foto do objeto
optional, not saved|opcional, no se guarda|opcional, não é guardada
Temporary item photo|Foto temporal del objeto|Foto temporária do objeto
Suggest object tag|Sugerir etiqueta del objeto|Sugerir etiqueta do objeto
Use suggested tag|Usar la etiqueta sugerida|Usar a etiqueta sugerida
Works for common objects only. Add specific details yourself.|Solo reconoce objetos comunes. Añade tú los detalles.|Só reconhece objetos comuns. Acrescenta os detalhes.
Save confirmed record|Guardar registro confirmado|Guardar registo confirmado
02 / HANDOVER|02 / RELEVO|02 / PASSAGEM DE TURNO
Shift queue|Cola del turno|Fila do turno
Log something new ↑|Nuevo registro ↑|Novo registo ↑
Search the details staff confirmed. A match is a lead, not proof of ownership.|Busca en los detalles confirmados por el personal. Una coincidencia es una pista, no una prueba de propiedad.|Pesquisa nos detalhes confirmados pela equipa. Uma correspondência é uma pista, não uma prova de propriedade.
Search records|Buscar registros|Pesquisar registos
Type|Tipo|Tipo
All workflows|Todos los tipos|Todos os tipos
Repairs|Reparaciones|Reparações
Loans|Préstamos|Empréstimos
Show|Mostrar|Mostrar
Active|Activos|Ativos
Resolved|Resuelto|Resolvido
All records|Todos los registros|Todos os registos
Preview handover export|Revisar el parte de relevo|Rever a passagem de turno
Download backup|Descargar copia de seguridad|Descarregar cópia de segurança
Clear demo records|Borrar datos de ejemplo|Apagar dados de exemplo
Restore records|Restaurar registros|Restaurar registos
Review restore|Revisar la restauración|Rever o restauro
Add new records|Añadir registros nuevos|Adicionar novos registos
Cancel|Cancelar|Cancelar
Review handover export|Revisar el parte de relevo|Rever a passagem de turno
This file contains active records, without photos or history. Check all text for personal information before sending it anywhere.|Este archivo contiene registros activos, sin fotos ni historial. Comprueba que no haya datos personales antes de compartirlo.|Este ficheiro contém os registos ativos, sem fotos nem histórico. Confirma que não há dados pessoais antes de o partilhares.
Download handover JSON|Descargar relevo en JSON|Descarregar passagem de turno em JSON
Use one managed browser profile and back up the log. This is not a shared cloud system or an authoritative record. No customer names, room-linked identities, credentials, IDs or payment details.|Usa un perfil de navegador administrado y guarda copias de seguridad. No es un sistema en la nube ni un registro oficial. No escribas nombres, datos que identifiquen al cliente, credenciales, documentos de identidad ni datos de pago.|Usa um perfil de navegador gerido e faz cópias de segurança. Não é um sistema na nuvem nem um registo oficial. Não introduzas nomes, dados que identifiquem clientes, credenciais, documentos de identificação ou dados de pagamento.
The public demo is for sample data only. Do not enter real customer information.|La demo pública es solo para datos de ejemplo. No introduzcas datos reales de clientes.|A demonstração pública destina-se apenas a dados de exemplo. Não introduzas dados reais de clientes.
Black USB-C charger|Cargador USB-C negro|Carregador USB-C preto
Customer reports a black charger|Un cliente busca un cargador negro|Um cliente procura um carregador preto
Loose cupboard hinge|Bisagra del armario suelta|Dobradiça do armário solta
Presentation kit|Equipo de presentación|Kit de apresentação
Restricted item|Objeto restringido|Objeto restrito
Secure cabinet · bin B04|Armario seguro · B04|Armário seguro · B04
Lobby seating area|Zona de asientos del vestíbulo|Zona de espera do átrio
Ground floor · service corridor|Planta baja · pasillo de servicio|Rés do chão · corredor de serviço
AV desk · kit A07|Mostrador audiovisual · kit A07|Balcão audiovisual · kit A07
braided cable, Samsung|cable trenzado, Samsung|cabo entrançado, Samsung
Front desk|Recepción|Receção
Verify claimant before release|Verificar antes de entregar|Confirmar o proprietário antes da entrega
Try black charger braided cable|Prueba «cargador negro cable trenzado»|Experimenta «carregador preto cabo entrançado»
Stored|Guardado|Guardado
Looking|En búsqueda|Em procura
Claim pending|Reclamación pendiente|Pedido pendente
Possible match|Posible coincidencia|Possível correspondência
Returned|Devuelto|Devolvido
Disposed|Desechado|Eliminado
Open|Abrir|Abrir
Assigned|Asignado|Atribuído
Out|Prestado|Emprestado
Exception|Incidencia|Ocorrência
Closed|Cerrado|Fechado
Status|Estado|Estado
Reference|Referencia|Referência
Details|Detalles|Detalhes
Location|Ubicación|Localização
Team|Equipo|Equipa
Due|Vencimiento|Prazo
Candidate|Posible coincidencia|Possível correspondência
Not set|Sin fecha|Sem data
Follow-up overdue|Seguimiento vencido|Seguimento em atraso
Matched:|Coincide con:|Coincide com:
SAMPLE|EJEMPLO|EXEMPLO
No strong match. Try a short, distinctive detail or check the filters.|No hay coincidencias claras. Prueba un detalle distintivo o revisa los filtros.|Sem correspondências claras. Experimenta um pormenor distintivo ou verifica os filtros.
No records in this view.|No hay registros en esta vista.|Não há registos nesta vista.
Next status|Siguiente estado|Próximo estado
(no status change)|(sin cambiar el estado)|(sem alterar o estado)
Reason or next action|Motivo o siguiente paso|Motivo ou próximo passo
Candidate found item|Posible objeto encontrado|Possível objeto encontrado
No candidate linked|Ningún objeto vinculado|Nenhum objeto associado
Previously linked:|Vinculado anteriormente:|Associado anteriormente:
Verification or approval confirmed by staff|Verificación o aprobación confirmada por el personal|Verificação ou autorização confirmada pela equipa
Save status|Guardar estado|Guardar estado
Confirm staff verification or approval before closing.|Confirma la verificación o aprobación del personal antes de cerrar.|Confirma a verificação ou autorização da equipa antes de fechar.
Enter a team and a reason or next action.|Indica el equipo y un motivo o siguiente paso.|Indica a equipa e o motivo ou próximo passo.
Link a found item, or keep the inquiry open.|Vincula un objeto encontrado o deja abierta la consulta.|Associa um objeto encontrado ou mantém o pedido em aberto.
The update was not saved.|No se ha guardado el cambio.|A alteração não foi guardada.
Back to queue|Volver a la cola|Voltar à fila
Delete this closed record|Eliminar este registro cerrado|Apagar este registo fechado
Permanently remove this closed record from this browser? Existing exports are not deleted.|¿Eliminar este registro cerrado del navegador? No se borrarán las exportaciones existentes.|Apagar este registo fechado do navegador? As exportações anteriores não serão apagadas.
Closed record removed.|Registro cerrado eliminado.|Registo fechado apagado.
Local history|Historial local|Histórico local
Checking photo locally…|Analizando la foto en el dispositivo…|A analisar a foto no dispositivo…
Use a JPEG, PNG or WebP under 8 MB.|Usa un JPEG, PNG o WebP de menos de 8 MB.|Usa um JPEG, PNG ou WebP com menos de 8 MB.
Image could not be decoded. Continue manually.|No se pudo abrir la imagen. Continúa manualmente.|Não foi possível abrir a imagem. Continua manualmente.
AI unavailable. You can still save the record manually.|IA no disponible. Puedes guardar el registro manualmente.|IA indisponível. Podes guardar o registo manualmente.
Suggested:|Sugerencia:|Sugestão:
Add it only if correct.|Añádela solo si es correcta.|Adiciona-a apenas se estiver correta.
No confident common-object tag. Enter the description yourself.|No se ha reconocido ningún objeto con suficiente certeza. Introduce la descripción.|Não foi possível reconhecer um objeto com confiança. Introduz a descrição.
Complete description, location, team and next action.|Completa la descripción, la ubicación, el equipo y el siguiente paso.|Preenche a descrição, o local, a equipa e o próximo passo.
Sample records are already present.|Ya hay registros de ejemplo.|Já existem registos de exemplo.
Three sample records added.|Se añadieron tres registros de ejemplo.|Foram adicionados três registos de exemplo.
Remove sample records only?|¿Eliminar solo los registros de ejemplo?|Apagar apenas os registos de exemplo?
Sample records removed.|Registros de ejemplo eliminados.|Registos de exemplo apagados.
No new records in this backup. Nothing was changed.|No hay registros nuevos en esta copia. No se ha cambiado nada.|Não há registos novos nesta cópia. Nada foi alterado.
Restore rejected: invalid, oversized, duplicate or unsupported backup. Nothing was changed.|Restauración rechazada: copia inválida, demasiado grande, duplicada o incompatible. No se ha cambiado nada.|Restauro rejeitado: cópia inválida, demasiado grande, duplicada ou incompatível. Nada foi alterado.
No new records. Nothing was changed.|No hay registros nuevos. No se ha cambiado nada.|Não há registos novos. Nada foi alterado.
Local records could not be read. Saving is disabled; preserve the browser data before troubleshooting.|No se pudieron leer los registros. Se ha deshabilitado el guardado; conserva los datos del navegador.|Não foi possível ler os registos. A gravação está desativada; preserva os dados do navegador.
Saving is disabled because local records could not be loaded.|No se puede guardar porque no se pudieron cargar los registros.|Não é possível guardar porque não foi possível carregar os registos.
Not saved: browser storage is unavailable or the pilot's 500-record limit was reached.|No se ha guardado: almacenamiento no disponible o límite de 500 registros alcanzado.|Não foi guardado: armazenamento indisponível ou limite de 500 registos atingido.
Local records may have changed; reload before adding new records.|Es posible que hayan cambiado los registros. Recarga antes de añadir otros.|Os registos podem ter mudado. Recarrega antes de adicionar outros.
Saved|Guardado|Guardado
Restored|Restaurados|Restaurados
new record(s).|registros nuevos.|registos novos.
already present and will be skipped. Existing records will not be overwritten.|ya existen y se omitirán. No se sobrescribirán los registros existentes.|já existem e serão ignorados. Os registos existentes não serão substituídos.
record|registro|registo
records|registros|registos
possible matches|posibles coincidencias|possíveis correspondências
Workspace|Espacio de trabajo|Área de trabalho
Queue summary|Resumen de la cola|Resumo da fila
SECTOR PLAYBOOK|CASOS DE USO|CASOS DE UTILIZAÇÃO
From “who has it?” to “here’s what’s next.”|De «¿quién lo tiene?» a «esto es lo que toca hacer».|De «quem tem isto?» a «é isto que falta fazer».
For desks still juggling a binder, spreadsheet and group chat. Illustrative workflows, not customer case studies.|Para equipos que aún usan archivadores, hojas de cálculo y chats. Son ejemplos de uso, no casos de clientes.|Para equipas que ainda usam dossiers, folhas de cálculo e conversas de grupo. São exemplos de utilização, não casos de clientes.
TendKeep field guide: a charger, a door hinge and a projector kit, each with a team and a next step.|Guía de TendKeep: un cargador, una bisagra y un kit de proyector, cada uno con un equipo y un siguiente paso.|Guia TendKeep: um carregador, uma dobradiça e um kit de projetor, cada um com uma equipa e um próximo passo.
SHIFT OPERATIONS|OPERACIONES DE TURNO|OPERAÇÕES DO TURNO
Find it.|Encuéntralo.|Encontra-o.
Follow it through.|Haz el seguimiento.|Acompanha-o até ao fim.
Lost property, repairs and loans in one place.|Objetos perdidos, reparaciones y préstamos en un solo lugar.|Objetos perdidos, reparações e empréstimos num só lugar.
Open operations desk|Abrir mesa de operaciones|Abrir balcão de operações
Original illustrated field guide|Guía práctica ilustrada original|Guia prático ilustrado original
Pause artwork motion|Pausar la animación|Pausar a animação
Try a handover example|Prueba un ejemplo de relevo|Experimenta um exemplo de passagem de turno
Explore lost property|Explorar objetos perdidos|Explorar objetos perdidos
Explore repairs|Explorar reparaciones|Explorar reparações
Explore equipment loans|Explorar préstamos de equipo|Explorar empréstimos de equipamento
Explore the interactive handover|Explorar el relevo interactivo|Explorar a passagem de turno interativa
TENDKEEP / FIELD GUIDE|TENDKEEP / GUÍA PRÁCTICA|TENDKEEP / GUIA PRÁTICO
Follow a record through the shift|Sigue un registro durante el turno|Acompanha um registo durante o turno
Fictional examples. This tour does not change your records.|Ejemplos ficticios. Este recorrido no modifica tus registros.|Exemplos fictícios. Este percurso não altera os teus registos.
Choose a workflow|Elige un proceso|Escolhe um processo
Lost property|Objetos perdidos|Objetos perdidos
Repairs|Reparaciones|Reparações
Equipment loans|Préstamos de equipo|Empréstimos de equipamento
Handover stages|Etapas del relevo|Etapas da passagem de turno
Previous step|Paso anterior|Passo anterior
Next step|Siguiente paso|Próximo passo
Restart this example|Reiniciar el ejemplo|Recomeçar o exemplo
Loose door hinge|Bisagra de puerta suelta|Dobradiça de porta solta
Projector kit|Kit de proyector|Kit de projetor
Log the charger and its storage location: bin B04.|Registra el cargador y dónde se guarda: caja B04.|Regista o carregador e onde está guardado: caixa B04.
Reception searches by description and checks the likely match.|Recepción busca por descripción y comprueba la posible coincidencia.|A receção pesquisa pela descrição e verifica a possível correspondência.
Staff verify the claim before recording the return.|El personal verifica la reclamación antes de registrar la devolución.|A equipa verifica o pedido antes de registar a devolução.
Log the loose hinge and identify the meeting-room door.|Registra la bisagra suelta e identifica la puerta de la sala.|Regista a dobradiça solta e identifica a porta da sala.
Assign Engineering and state what they need to check.|Asigna la tarea a Mantenimiento e indica qué debe comprobar.|Atribui a tarefa à Manutenção e indica o que deve verificar.
Engineering confirms the repair before closing the record.|Mantenimiento confirma la reparación antes de cerrar el registro.|A Manutenção confirma a reparação antes de encerrar o registo.
Log the kit, the loan reference and when it is due back.|Registra el kit, la referencia del préstamo y la hora de devolución.|Regista o kit, a referência do empréstimo e a hora de devolução.
Give Events the return location and the next check.|Indica a Eventos dónde se devuelve y qué debe comprobar.|Indica à equipa de Eventos o local de devolução e o que deve verificar.
Events check the contents before marking the kit returned.|Eventos comprueba el contenido antes de marcar el kit como devuelto.|A equipa de Eventos verifica o conteúdo antes de registar a devolução.
Privacy & support|Privacidad y ayuda|Privacidade e apoio
`;
const table = Object.fromEntries(pairs.trim().split("\n").map(row=>{const [key,es,pt]=row.split("|");return [key,[es,pt]];}));
const extra = window.nsSectors || {};
Object.assign(table,extra);
let lang="en";try{const x=localStorage.getItem("nextshift.language");if(["en","es","pt-PT"].includes(x))lang=x;}catch{}
const L=s=>lang==="en"||!table[s]?s:table[s][lang==="es"?0:1]||s;
const originals=[];
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
for(let n=walker.nextNode();n;n=walker.nextNode()){
 if(!n.nodeValue.trim()||n.parentElement.closest('script, [translate="no"]'))continue;
 originals.push([n,n.nodeValue]);
}
const attributes=[];
for(const e of document.querySelectorAll("[placeholder],[aria-label],[alt]")) for(const name of ["placeholder","aria-label","alt"]) if(e.hasAttribute(name)) attributes.push([e,name,e.getAttribute(name)]);
function translate(){
 document.documentElement.lang=lang;
 for(const [n,s] of originals)n.nodeValue=s.replace(/\S(?:[\s\S]*\S)?/,v=>L(v));
 for(const [e,k,v] of attributes)e.setAttribute(k,L(v));
 const overview=document.querySelector(".overview");
 overview.src=(lang==="en"?"tendkeep-overview.svg":lang==="es"?"tendkeep-overview-es.svg":"tendkeep-overview-pt.svg")+(overview.dataset.still==="true"?"#still":"");
}
const pick=document.getElementById("locale");pick.value=lang;
pick.addEventListener("change",()=>{lang=pick.value;try{localStorage.setItem("nextshift.language",lang)}catch{}translate();document.dispatchEvent(new Event("ns:locale"));});
window.nsL=L;window.nsLanguage=()=>lang;translate();
})();
