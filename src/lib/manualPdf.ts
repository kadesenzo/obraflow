import { jsPDF } from "jspdf";

export const MANUAL_SECTIONS: {
  title: string;
  intro: string;
  bullets: string[];
}[] = [
  {
    title: "1. Primeiros passos: começando do zero",
    intro:
      "O sistema inicia completamente limpo para você cadastrar apenas informações reais da sua construtora. Siga esta ordem recomendada para aproveitar todas as integrações automáticas:",
    bullets: [
      "1) Cadastro inicial: crie sua conta e informe nome da construtora, responsável, cidade, CNPJ (opcional) e WhatsApp.",
      "2) Obras: cadastre sua primeira obra. Ao criar uma obra, as 9 etapas padrão do cronograma (Terraplanagem até Entrega) são geradas automaticamente.",
      "3) Equipes e permissões: cadastre engenheiros, mestres, financeiro e almoxarife, definindo cargo, valor/hora e obras alocadas.",
      "4) Fornecedores e Materiais: cadastre fornecedores e itens de estoque com quantidade mínima para ativar alertas de reposição.",
      "5) Operação diária: utilize o Diário de Obra Inteligente, Cronograma Gantt, Notas & OS e Lançamentos Financeiros.",
      "6) Relatórios e Portal do Cliente: gere relatórios em PDF/CSV e libere exatamente o que o proprietário deve acompanhar.",
    ],
  },
  {
    title: "2. Dashboard principal",
    intro:
      "A tela inicial resume toda a operação em tempo real, com filtros por obra e por período (30 dias, 90 dias ou todo o período).",
    bullets: [
      "Indicadores: total de obras, em andamento, concluídas, atrasadas, faturamento recebido, despesas realizadas e resultado financeiro.",
      "Gráficos: comparação de receitas x despesas por obra e avanço físico sincronizado ao cronograma.",
      "Alertas automáticos: materiais abaixo do estoque mínimo, contas atrasadas, diários aguardando aprovação e OS urgentes.",
      "Atividades recentes: linha do tempo unificada de diários, ordens de serviço e movimentações de estoque.",
    ],
  },
  {
    title: "3. Gestão de obras (ambiente por obra)",
    intro:
      "Cada obra funciona como um ambiente separado. Ao clicar em 'Abrir ambiente da obra', você acessa 11 abas dedicadas:",
    bullets: [
      "Visão geral: endereço, cliente, engenheiro, orçamento inicial, valor contratado e resumo executivo.",
      "Cronograma, Diário, Financeiro, Materiais, Equipe, Fotografias, Documentos, Notas & OS, Ocorrências e Relatórios.",
      "Você pode registrar ocorrências diretamente dentro da obra e marcá-las como resolvidas quando concluídas.",
    ],
  },
  {
    title: "4. Diário de obra inteligente (com áudio e IA)",
    intro:
      "Substitui cadernos e mensagens soltas no WhatsApp. O mestre de obras registra o dia em segundos:",
    bullets: [
      "Envie texto livre ou clique em 'Gravar áudio' para transcrever a fala diretamente em português.",
      "Anexe fotografias, vídeos ou documentos do dia.",
      "Clique em 'Estruturar com IA': o Agente de Diário separa título, clima, atividades, equipe, materiais recebidos e ocorrências.",
      "Fluxo de aprovação: envie para revisão ou aprove diretamente. Apenas registros marcados como 'No portal' aparecem para o cliente.",
    ],
  },
  {
    title: "5. Cronograma inteligente (Gantt e Calendário)",
    intro:
      "Organize as 9 etapas padrão da construção civil ou adicione etapas personalizadas com dependências.",
    bullets: [
      "Alterne entre visualização em gráfico de Gantt e Calendário mensal.",
      "Ajuste o percentual de conclusão pelo controle deslizante: o progresso geral da obra é recalculado automaticamente.",
      "Marque etapas como 'Atrasada' para destacar alertas no Dashboard e no ambiente da obra.",
      "Clique em 'Analisar atrasos' para receber recomendações de recuperação de prazo pelo Agente de Cronograma.",
    ],
  },
  {
    title: "6. Notas e Ordens de Serviço (OS)",
    intro:
      "Controle completo de ordens de serviço, notas fiscais de compra, recibos e notas rápidas de obra.",
    bullets: [
      "Emita OS com numeração automática (OS, NF, REC ou NT), prioridade, responsável, prazo, itens/valores e checklist clicável.",
      "Use o botão 'Lançar no Financeiro' para enviar o valor total da OS/Nota direto para contas a pagar.",
      "Use o botão 'Imprimir / PDF' para gerar a ordem formatada em folha A4 com campos de assinatura.",
      "Escolha se a OS/Nota fica interna ou liberada no Portal do Cliente.",
    ],
  },
  {
    title: "7. Financeiro das obras e geral",
    intro:
      "Funciona tanto por obra individual quanto no consolidado da construtora (incluindo despesas gerais de escritório).",
    bullets: [
      "Entradas: pagamentos de clientes, parcelas de contratos e receitas adicionais.",
      "Saídas: materiais, mão de obra, equipamentos, transporte, terceirizados e despesas operacionais.",
      "Acompanhe orçamento inicial, total recebido, total gasto, contas pendentes, resultado realizado e previsto.",
      "Exporte a tabela filtrada em CSV e clique em 'Analisar com IA' para parecer de fluxo de caixa com base nos dados reais.",
    ],
  },
  {
    title: "8. Materiais, estoque, fornecedores e compras",
    intro:
      "O módulo de suprimentos integra cotações, pedidos de compra, estoque e financeiro:",
    bullets: [
      "Materiais: defina saldo inicial, estoque mínimo e preço unitário. Quando o saldo fica igual ou abaixo do mínimo, o alerta 'Repor' é ativado.",
      "Movimentações: registre entradas, saídas vinculadas a obras e ajustes de inventário.",
      "Cotações comparativas: compare propostas de dois ou mais fornecedores lado a lado (destacando o menor preço).",
      "Pedidos de compra: ao clicar em 'Receber (Estoque + Fin.)', o sistema dá entrada automática no material vinculado e lança a conta a pagar no Financeiro.",
    ],
  },
  {
    title: "9. Equipes, horas e permissões (RBAC)",
    intro:
      "Gerencie profissionais, custo/hora e visibilidade dos módulos por cargo.",
    bullets: [
      "Cadastre funcionários com cargo, telefone, e-mail, documento/CREA/ASO e valor/hora.",
      "Aponte horas trabalhadas por obra e acompanhe o custo estimado automaticamente.",
      "Use o 'Perfil de acesso ativo' no topo do sistema para testar a visualização de Administrador, Engenheiro, Mestre, Financeiro, Almoxarife ou Cliente.",
    ],
  },
  {
    title: "10. Documentos, contratos e Portal do Cliente",
    intro:
      "Centralize contratos, orçamentos, notas fiscais, comprovantes, projetos, plantas, relatórios e aditivos.",
    bullets: [
      "Anexos até 1,2 MB ficam salvos diretamente para download imediato dentro do sistema.",
      "No Portal do Cliente, clique em 'Configurar visibilidade' para ligar/desligar progresso, fotos, cronograma, relatórios, documentos, OS e comunicados.",
      "Publique comunicados curtos que aparecem imediatamente para o proprietário.",
    ],
  },
  {
    title: "11. Os 7 Agentes de IA e Central WhatsApp",
    intro:
      "Todos os agentes consultam exclusivamente os dados reais cadastrados no sistema (nunca inventam valores):",
    bullets: [
      "Agentes disponíveis: Assistente, Obras, Financeiro, Cronograma, Compras, Diário e Relatórios.",
      "Exemplos: 'Como está minha obra?', 'Analise contas atrasadas', 'O que preciso comprar com urgência?'.",
      "WhatsApp / Campo: cole ou teste mensagens livres de campo; o roteador IA cria automaticamente um rascunho no Diário, uma OS, uma Ocorrência ou responde a consulta.",
      "Aviso importante: cálculos financeiros usam dados reais do sistema; decisões técnicas, estruturais e de segurança permanecem sob responsabilidade de profissionais habilitados.",
    ],
  },
  {
    title: "12. Relatórios, backup e banco de dados futuro",
    intro:
      "Exporte informações gerenciais e mantenha cópias de segurança enquanto prepara o banco definitivo.",
    bullets: [
      "8 modelos de relatório: Executivo, Gerencial, Diário de Obra, Financeiro, Cronograma, Materiais, Equipe e Fotográfico.",
      "Gere resumo executivo com IA, salve no histórico, libere ao Portal do Cliente, baixe em CSV ou exporte em PDF.",
      "Em 'Configurações e planos', use 'Exportar JSON' para salvar backup completo e 'Importar backup' para restaurar ou migrar seus dados.",
      "Todos os dados ficam salvos localmente neste navegador até que você decida conectar um banco de dados em nuvem (PostgreSQL, Firestore ou outro backend).",
    ],
  },
];

export function downloadBuildFlowManualPdf(companyName?: string) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const maxWidth = pageWidth - marginX * 2;
  let y = 20;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 20;
    }
  };

  // Cover page header banner
  doc.setFillColor(17, 22, 31);
  doc.rect(0, 0, pageWidth, 62, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.text("BuildFlow AI", marginX, 27);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(203, 213, 225);
  doc.text("Manual Oficial de Uso e Guia de Implantação", marginX, 37);

  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  const subtitle = companyName?.trim()
    ? `Preparado para: ${companyName.trim()}  ·  Versão 1.0  ·  Uso do zero`
    : "Plataforma SaaS B2B de Gestão de Obras  ·  Versão 1.0  ·  Uso do zero";
  doc.text(subtitle, marginX, 49);

  // Intro box
  y = 76;
  doc.setFillColor(245, 246, 248);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, maxWidth, 26, 2, 2, "FD");

  doc.setTextColor(30, 64, 175);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Visão Geral da Plataforma", marginX + 6, y + 8);

  doc.setTextColor(51, 65, 85);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.2);
  const introText =
    "A BuildFlow AI centraliza gestão de obras, diário inteligente, cronograma Gantt, notas e ordens de serviço (OS), financeiro, estoque, fornecedores, equipes, documentos, portal do cliente e 7 agentes de IA em um único ambiente. Este guia explica passo a passo como configurar e operar o sistema do zero.";
  doc.text(doc.splitTextToSize(introText, maxWidth - 12), marginX + 6, y + 14.5);

  y += 38;

  // Sections
  for (const section of MANUAL_SECTIONS) {
    ensureSpace(32);

    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y - 3, pageWidth - marginX, y - 3);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 39);
    const titleLines = doc.splitTextToSize(section.title, maxWidth);
    doc.text(titleLines, marginX, y + 3);
    y += titleLines.length * 5.5 + 3;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.4);
    doc.setTextColor(71, 85, 105);
    const descLines = doc.splitTextToSize(section.intro, maxWidth);
    ensureSpace(descLines.length * 4.5 + 4);
    doc.text(descLines, marginX, y);
    y += descLines.length * 4.5 + 3.5;

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9.2);
    for (const bullet of section.bullets) {
      const bLines = doc.splitTextToSize(`•  ${bullet}`, maxWidth - 4);
      ensureSpace(bLines.length * 4.5 + 3);
      doc.text(bLines, marginX + 2, y);
      y += bLines.length * 4.5 + 2.2;
    }

    y += 5;
  }

  // Final Footer page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.text("BuildFlow AI — Guia Completo do Sistema", marginX, pageHeight - 8);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
      align: "right",
    });
  }

  doc.save("Manual-BuildFlow-AI.pdf");
}
