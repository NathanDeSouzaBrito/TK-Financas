# Organizador de Despesas Mensais

Um site estático, simples e profissional, para organizar salário, despesas mensais (únicas, parceladas e recorrentes) e visualizar um gráfico de resumo com salário, total de gastos e sobra.

## Como usar

1. Abra o arquivo `index.html` no seu navegador (clique duas vezes).
2. Selecione o **mês** no topo.
3. Defina o **salário** do mês e, se quiser, marque **Aplicar aos próximos 12 meses**.
4. Adicione **despesas**:
   - **Única**: conta pontual no mês.
   - **Parcelada**: informe o valor da **parcela mensal** e o **nº de parcelas**; será contado nos meses seguintes.
   - **Recorrente**: valor mensal repetido a partir do mês selecionado; informe um fim (opcional).
5. Veja o **Resumo do Mês** e o **Gráfico** atualizados.
6. Na tabela, você pode **excluir** uma despesa (remove o plano inteiro, no caso de parceladas/recorrentes).

### Gráfico por Categoria
Há um gráfico do tipo **pizza (doughnut)** que mostra a distribuição dos gastos por categoria no mês selecionado.

### Modo escuro
Use o toggle **Modo escuro** no topo. Sua preferência fica salva no navegador e será aplicada automaticamente quando você abrir ou atualizar o site.

### Calendário inteligente
- Mostra o mês baseado no seletor de mês.
- Destaca o **dia atual** automaticamente.
- Exibe **data por extenso** e **horário em tempo real** (atualiza a cada segundo). Na virada de dia, o calendário atualiza a marcação de hoje.

## Persistência dos dados
Os dados ficam salvos no `localStorage` do navegador. Caso troque de computador ou apague os dados do navegador, eles serão removidos. Se quiser, posso adicionar exportação/importação de backup.

## Tecnologias
- HTML, CSS, JavaScript (sem backend)
- Chart.js via CDN

## Próximos incrementos (se desejar)
- Exportar/Importar dados em JSON
- Gráfico por **categoria** (pizza) e metas
- Campos adicionais (data, observações)
- Modo escuro
