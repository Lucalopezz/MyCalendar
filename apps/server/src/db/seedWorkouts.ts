import type { Db } from './connection.js';
import { withTransaction } from './connection.js';

interface MuscleSeed {
  id: string;
  name: string;
  region: 'upper' | 'lower' | 'core';
  minSets: number;
  maxSets: number;
}

interface ExerciseSeed {
  id: string;
  name: string;
  primary: string;
  secondary?: string[];
  equipment: string;
  notes?: string;
  performed: boolean;
}

const MUSCLE_GROUPS: MuscleSeed[] = [
  { id: 'peito', name: 'Peito', region: 'upper', minSets: 6, maxSets: 14 },
  { id: 'dorsais', name: 'Dorsais (Lats)', region: 'upper', minSets: 6, maxSets: 14 },
  { id: 'upper_back', name: 'Upper Back / Trapézio', region: 'upper', minSets: 6, maxSets: 14 },
  { id: 'deltoide_anterior', name: 'Deltóide Anterior', region: 'upper', minSets: 2, maxSets: 10 },
  { id: 'deltoide_lateral', name: 'Deltóide Lateral', region: 'upper', minSets: 6, maxSets: 16 },
  { id: 'deltoide_posterior', name: 'Deltóide Posterior', region: 'upper', minSets: 4, maxSets: 12 },
  { id: 'biceps', name: 'Bíceps', region: 'upper', minSets: 4, maxSets: 12 },
  { id: 'triceps', name: 'Tríceps', region: 'upper', minSets: 4, maxSets: 12 },
  { id: 'antebraco', name: 'Antebraço', region: 'upper', minSets: 2, maxSets: 10 },
  { id: 'quadriceps', name: 'Quadríceps', region: 'lower', minSets: 6, maxSets: 14 },
  { id: 'posterior', name: 'Posterior de Coxa', region: 'lower', minSets: 6, maxSets: 14 },
  { id: 'gluteos', name: 'Glúteos', region: 'lower', minSets: 4, maxSets: 12 },
  { id: 'adutores', name: 'Adutores', region: 'lower', minSets: 2, maxSets: 8 },
  { id: 'panturrilha', name: 'Panturrilha', region: 'lower', minSets: 4, maxSets: 12 },
  { id: 'abdomen', name: 'Abdômen / Core', region: 'core', minSets: 4, maxSets: 12 },
  { id: 'lombar', name: 'Lombar / Eretores', region: 'core', minSets: 2, maxSets: 8 },
];

const EXERCISES: ExerciseSeed[] = [
  // =========================================================================
  // 1. EXERCISES ALREADY PERFORMED (Hevy history & saved routines)
  // =========================================================================
  // Chest
  { id: 'ex_supino_reto_barra', name: 'Supino Reto (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', performed: true },
  { id: 'ex_supino_reto_smith', name: 'Supino Reto (Smith)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Smith', performed: true },
  { id: 'ex_supino_reto_halter', name: 'Supino Reto (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', performed: true },
  { id: 'ex_supino_inclinado_barra', name: 'Supino Inclinado (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_inclinado_halter', name: 'Supino Inclinado (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_inclinado_smith', name: 'Supino Inclinado (Smith)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Smith', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_inclinado_maq', name: 'Supino Inclinado (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_sentado_maq', name: 'Supino Sentado (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_voador_pec_deck', name: 'Voador / Pec Deck', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_crucifixo_maq', name: 'Crucifixo (Máquina)', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_crucifixo_polia', name: 'Crucifixo na Polia', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_crucifixo_baixo_polia', name: 'Crucifixo Baixo na Polia', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Polia / Cabo', notes: 'Ênfase em peitoral superior', performed: true },

  // Back
  { id: 'ex_puxada_alta_cabo', name: 'Puxada Alta (Cabo)', primary: 'dorsais', secondary: ['biceps', 'upper_back', 'antebraco'], equipment: 'Cabo', performed: true },
  { id: 'ex_puxada_alta_fechada', name: 'Puxada Alta - Pegada Fechada', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_puxador_frente_triangulo', name: 'Puxador Frente Triângulo', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_puxada_alta_polia', name: 'Puxada Alta na Polia', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_puxada_polia_uni', name: 'Puxada Polia Unilateral', primary: 'dorsais', secondary: ['biceps'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_puxada_uni', name: 'Puxada Unilateral', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Máquina / Cabo', performed: true },
  { id: 'ex_remada_serrote', name: 'Remada Serrote (Halter)', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Halter', performed: true },
  { id: 'ex_remada_uni_polia', name: 'Remada Unilateral na Polia', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_remada_corda_sentado', name: 'Remada (Corda) Sentado', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Cabo / Corda', performed: true },
  { id: 'ex_remada_barra_t', name: 'Remada na Barra T', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Barra T', performed: true },
  { id: 'ex_remada_barra_t_apoio', name: 'Remada na Barra T com Apoio no Peito', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Máquina', performed: true },
  { id: 'ex_remada_inclinada_apoio', name: 'Remada Inclinada com Apoio no Peito', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Halter / Banco', performed: true },
  { id: 'ex_remada_iso_lat', name: 'Remada Iso-Lateral (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remada_alta_iso_lat', name: 'Remada Alta Iso-Lateral (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remo_sentado_maq', name: 'Remo Sentado (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remadas_dobradas_barra', name: 'Remadas Dobradas (Barra)', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_puxada_bracos_esticados', name: 'Puxada com Braços Esticados (Corda)', primary: 'dorsais', secondary: ['triceps'], equipment: 'Cabo / Corda', performed: true },
  { id: 'ex_encolhimento_halter', name: 'Encolhimento (Halter)', primary: 'upper_back', secondary: ['antebraco'], equipment: 'Halter', notes: 'Foco em trapézio superior', performed: true },
  { id: 'ex_kelso_shrug', name: 'Kelso Shrug', primary: 'upper_back', secondary: ['antebraco'], equipment: 'Máquina / Barra', notes: 'Retração escapular focada em trapézio médio e romboides', performed: true },

  // Shoulders
  { id: 'ex_desenv_ombros_halter', name: 'Desenvolvimento de Ombros (Halter)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Halter', performed: true },
  { id: 'ex_desenv_ombros_maq', name: 'Desenvolvimento de Ombros (Máquina)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_desenv_ombros_anilhas', name: 'Desenvolvimento de Ombros (Máquina de Anilhas)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_elev_lateral_halter', name: 'Elevação Lateral (Halter)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Halter', performed: true },
  { id: 'ex_elev_lateral_cabo', name: 'Elevação Lateral (Cabo)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_elev_lateral_uni_cabo', name: 'Elevação Lateral Unilateral (Cabo)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_elev_lateral_sentado', name: 'Elevação Lateral Sentado (Halter)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Halter', performed: true },
  { id: 'ex_elev_frontal_cabo', name: 'Elevação Frontal (Cabo)', primary: 'deltoide_anterior', secondary: ['peito'], equipment: 'Cabo', performed: true },
  { id: 'ex_elev_frontal_halter', name: 'Elevação Frontal (Halter)', primary: 'deltoide_anterior', secondary: ['peito'], equipment: 'Halter', performed: true },
  { id: 'ex_aberturas_invertidas_corda', name: 'Aberturas Invertidas (Corda)', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Cabo / Corda', performed: true },

  // Biceps and forearms
  { id: 'ex_rosca_direta_halter', name: 'Rosca Direta (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Trabalha braquial e antebraço como sinergistas', performed: true },
  { id: 'ex_rosca_inclinada_halter', name: 'Rosca Inclinada (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Ênfase em alongamento da cabeça longa', performed: true },
  { id: 'ex_rosca_scott_barra', name: 'Rosca Scott (Barra)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Barra', performed: true },
  { id: 'ex_rosca_scott_maq', name: 'Rosca Scott (Máquina)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Máquina', performed: true },
  { id: 'ex_rosca_invertida_barra', name: 'Rosca Invertida (Barra)', primary: 'antebraco', secondary: ['biceps'], equipment: 'Barra', notes: 'Ênfase em braquiorradial', performed: true },
  { id: 'ex_rosca_punho_halter', name: 'Rosca de Punho (Halter)', primary: 'antebraco', secondary: [], equipment: 'Halter', notes: 'Flexores de punho e dedos', performed: true },
  { id: 'ex_extensao_punho_barra', name: 'Extensão de Punho (Barra)', primary: 'antebraco', secondary: [], equipment: 'Barra', notes: 'Extensores de punho', performed: true },
  { id: 'ex_flexao_punho_invertida', name: 'Flexão de Punho Invertida (Barra)', primary: 'antebraco', secondary: [], equipment: 'Barra', notes: 'Extensores de punho', performed: true },
  { id: 'ex_antebraco_san_su_lenk', name: 'Antebraço San Su Lenk', primary: 'antebraco', secondary: [], equipment: 'Barra / Cabo', performed: true },

  // Triceps
  { id: 'ex_triceps_acima_cabeca_cabo', name: 'Extensão de Tríceps Acima da Cabeça (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_triceps_frances_polia', name: 'Tríceps Francês (Polia)', primary: 'triceps', secondary: [], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_triceps_polia_uni', name: 'Tríceps na Polia Unilateral (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_ext_triceps_uni_cabo', name: 'Extensão de Tríceps Unilateral (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_ext_triceps_polia', name: 'Extensão de Tríceps na Polia', primary: 'triceps', secondary: [], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_triceps_testa_barra', name: 'Tríceps Testa (Barra)', primary: 'triceps', secondary: [], equipment: 'Barra', performed: true },

  // Quadriceps
  { id: 'ex_agachamento_hack', name: 'Agachamento Hack (Máquina)', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Máquina', performed: true },
  { id: 'ex_agachamento_smith', name: 'Agachamento (Smith)', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Smith', performed: true },
  { id: 'ex_leg_press_45', name: 'Leg Press 45º', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_leg_press_uni', name: 'Leg Press Unilateral (Máquina)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_leg_press_articulado', name: 'Leg Press Articulado', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_extensora', name: 'Cadeira Extensora (Máquina)', primary: 'quadriceps', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_extensora_uni', name: 'Cadeira Extensora Unilateral (Máquina)', primary: 'quadriceps', secondary: [], equipment: 'Máquina', performed: true },

  // Hamstrings and glutes
  { id: 'ex_rdl_barra', name: 'Levantamento Terra Romeno (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_lev_terra_step', name: 'Levantamento Terra no Step', primary: 'posterior', secondary: ['gluteos', 'lombar', 'quadriceps'], equipment: 'Barra', notes: 'Déficit no step (80–95% RM)', performed: true },
  { id: 'ex_stiff_barra', name: 'Stiff (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_mesa_flexora', name: 'Mesa Flexora (Máquina)', primary: 'posterior', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_flexora', name: 'Cadeira Flexora (Máquina)', primary: 'posterior', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_flexao_pernas_pe', name: 'Flexão de Pernas em Pé', primary: 'posterior', secondary: ['panturrilha'], equipment: 'Máquina', performed: true },
  { id: 'ex_elevacao_pelvica_barra', name: 'Elevação Pélvica (Barra)', primary: 'gluteos', secondary: ['posterior'], equipment: 'Barra', performed: true },
  { id: 'ex_cadeira_abdutora', name: 'Cadeira Abdutora (Máquina)', primary: 'gluteos', secondary: [], equipment: 'Máquina', notes: 'Glúteo médio e mínimo', performed: true },

  // Adductors
  { id: 'ex_cadeira_adutora', name: 'Cadeira Adutora (Máquina)', primary: 'adutores', secondary: [], equipment: 'Máquina', performed: true },

  // Calves
  { id: 'ex_panturrilha_leg', name: 'Panturrilha no Leg Press', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_leg_45', name: 'Panturrilha no Leg Press 45º', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_pe_smith', name: 'Panturrilha em Pé (Smith)', primary: 'panturrilha', secondary: [], equipment: 'Smith', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_pe_uni_barra', name: 'Panturrilha em Pé Unilateral (Barra)', primary: 'panturrilha', secondary: [], equipment: 'Barra', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_pe_uni_maq', name: 'Panturrilha em Pé Unilateral (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_ext_panturrilha_maq', name: 'Extensão de Panturrilha (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_sentado_elev', name: 'Elevação de Panturrilha Sentado (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Ênfase em sóleo', performed: true },

  // Abdominals
  { id: 'ex_abd_polia_corda', name: 'Abdominal na Polia (Corda)', primary: 'abdomen', secondary: [], equipment: 'Cabo / Corda', notes: 'Reto abdominal e oblíquos', performed: true },
  { id: 'ex_cable_crunch', name: 'Cable Crunch', primary: 'abdomen', secondary: [], equipment: 'Cabo / Corda', notes: 'Reto abdominal e oblíquos', performed: true },
  { id: 'ex_decline_crunch', name: 'Decline Crunch (Weighted)', primary: 'abdomen', secondary: [], equipment: 'Banco declinado', notes: 'Abdominal declinado com carga', performed: true },

  // =========================================================================
  // 2. ADDITIONAL EXERCISES TO CONSIDER
  // =========================================================================
  // Chest
  { id: 'ex_chest_press_maq', name: 'Chest Press (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', performed: false },
  { id: 'ex_supino_declinado_barra', name: 'Supino Declinado (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', performed: false },
  { id: 'ex_supino_declinado_halter', name: 'Supino Declinado (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', performed: false },
  { id: 'ex_crossover_alto_baixo', name: 'Crossover Alto para Baixo', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Cabo', performed: false },
  { id: 'ex_crossover_baixo_cima', name: 'Crossover Baixo para Cima', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Cabo', notes: 'Ênfase em peitoral superior', performed: false },
  { id: 'ex_flexao_braco', name: 'Flexão de Braço', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },

  // Back
  { id: 'ex_pull_up', name: 'Pull-up', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Barra fixa', performed: false },
  { id: 'ex_chin_up', name: 'Chin-up', primary: 'dorsais', secondary: ['biceps', 'antebraco'], equipment: 'Barra fixa', performed: false },
  { id: 'ex_remada_baixa_cabo', name: 'Remada Baixa (Cabo)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Cabo', performed: false },
  { id: 'ex_remada_cavalinho', name: 'Remada Cavalinho (Landmine)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Landmine', performed: false },
  { id: 'ex_remada_curvada_barra', name: 'Remada Curvada (Barra)', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'lombar'], equipment: 'Barra', performed: false },
  { id: 'ex_remada_articulada_maq', name: 'Remada Articulada (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: false },
  { id: 'ex_remada_cotovelos_abertos', name: 'Remada com Cotovelos Abertos', primary: 'upper_back', secondary: ['deltoide_posterior'], equipment: 'Cabo / Máquina', performed: false },
  { id: 'ex_pullover_maq', name: 'Pullover (Máquina)', primary: 'dorsais', secondary: ['peito', 'triceps'], equipment: 'Máquina', performed: false },
  { id: 'ex_pullover_halter', name: 'Pullover (Halter)', primary: 'dorsais', secondary: ['peito', 'triceps'], equipment: 'Halter', performed: false },
  { id: 'ex_straight_arm_pulldown', name: 'Straight Arm Pulldown', primary: 'dorsais', secondary: ['triceps'], equipment: 'Cabo', performed: false },
  { id: 'ex_face_pull', name: 'Face Pull', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Cabo / Corda', performed: false },

  // Shoulders
  { id: 'ex_arnold_press', name: 'Arnold Press', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Halter', performed: false },
  { id: 'ex_desenv_militar_barra', name: 'Desenvolvimento Militar (Barra)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Barra', performed: false },
  { id: 'ex_elev_lateral_maq', name: 'Elevação Lateral na Máquina', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Máquina', performed: false },
  { id: 'ex_crucifixo_inverso_maq', name: 'Crucifixo Inverso (Máquina)', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Máquina', performed: false },
  { id: 'ex_crucifixo_inverso_cabo', name: 'Crucifixo Inverso (Cabo)', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Cabo', performed: false },
  { id: 'ex_remada_alta_barra', name: 'Remada Alta (Barra)', primary: 'upper_back', secondary: ['deltoide_lateral'], equipment: 'Barra', notes: 'Trapézio superior e deltóide lateral', performed: false },

  // Biceps and forearms
  { id: 'ex_rosca_martelo_halter', name: 'Rosca Martelo (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Foco em braquial e braquiorradial', performed: false },
  { id: 'ex_rosca_martelo_corda', name: 'Rosca Martelo na Corda', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo / Corda', notes: 'Foco em braquial e braquiorradial', performed: false },
  { id: 'ex_rosca_bayesian_cabo', name: 'Rosca Bayesian (Cabo)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo', performed: false },
  { id: 'ex_rosca_concentrada', name: 'Rosca Concentrada', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', performed: false },
  { id: 'ex_rosca_direta_barra', name: 'Rosca Direta (Barra)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Barra', performed: false },
  { id: 'ex_rosca_cabo', name: 'Rosca no Cabo', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo', performed: false },
  { id: 'ex_rosca_zottman', name: 'Rosca Zottman', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', performed: false },

  // Triceps
  { id: 'ex_triceps_pushdown_barra', name: 'Triceps Pushdown (Barra)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: false },
  { id: 'ex_triceps_pushdown_corda', name: 'Triceps Pushdown (Corda)', primary: 'triceps', secondary: [], equipment: 'Cabo / Corda', performed: false },
  { id: 'ex_triceps_frances_halter', name: 'Triceps Francês (Halter)', primary: 'triceps', secondary: [], equipment: 'Halter', performed: false },
  { id: 'ex_triceps_testa_halter', name: 'Triceps Testa (Halter)', primary: 'triceps', secondary: [], equipment: 'Halter', performed: false },
  { id: 'ex_paralelas', name: 'Paralelas', primary: 'triceps', secondary: ['peito', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_supino_fechado', name: 'Supino Fechado', primary: 'triceps', secondary: ['peito', 'deltoide_anterior'], equipment: 'Barra', performed: false },

  // Quadriceps
  { id: 'ex_agachamento_livre', name: 'Agachamento Livre', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Barra', performed: false },
  { id: 'ex_agachamento_frontal', name: 'Agachamento Frontal', primary: 'quadriceps', secondary: ['gluteos', 'abdomen'], equipment: 'Barra', performed: false },
  { id: 'ex_bulgarian_split_squat', name: 'Bulgarian Split Squat', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Halter', performed: false },
  { id: 'ex_afundo_halter', name: 'Afundo (Halter)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Halter', performed: false },
  { id: 'ex_passada_halter', name: 'Passada (Halter)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Halter', performed: false },
  { id: 'ex_sissy_squat', name: 'Sissy Squat', primary: 'quadriceps', secondary: [], equipment: 'Peso corporal', performed: false },

  // Hamstrings and glutes
  { id: 'ex_nordic_curl', name: 'Nordic Curl', primary: 'posterior', secondary: ['panturrilha'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_glute_ham_raise', name: 'Glute Ham Raise', primary: 'posterior', secondary: ['gluteos'], equipment: 'Máquina', performed: false },
  { id: 'ex_flexora_nordica_assistida', name: 'Flexora Nórdica Assistida', primary: 'posterior', secondary: ['gluteos'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_good_morning_barra', name: 'Good Morning (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: false },
  { id: 'ex_pull_through_cabo', name: 'Pull Through (Cabo)', primary: 'gluteos', secondary: ['posterior'], equipment: 'Cabo', performed: false },
  { id: 'ex_coice_polia', name: 'Coice na Polia', primary: 'gluteos', secondary: ['posterior'], equipment: 'Polia / Cabo', performed: false },
  { id: 'ex_reverse_hyper', name: 'Reverse Hyperextension', primary: 'gluteos', secondary: ['posterior', 'lombar'], equipment: 'Máquina', performed: false },

  // Calves
  { id: 'ex_panturrilha_pe_maq', name: 'Panturrilha em Pé (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', performed: false },
  { id: 'ex_panturrilha_sentado_maq', name: 'Panturrilha Sentado (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Ênfase em sóleo', performed: false },
  { id: 'ex_panturrilha_uni_leg', name: 'Panturrilha Unilateral no Leg Press', primary: 'panturrilha', secondary: [], equipment: 'Máquina', performed: false },

  // Abdominals
  { id: 'ex_abd_maquina', name: 'Abdominal Máquina', primary: 'abdomen', secondary: [], equipment: 'Máquina', performed: false },
  { id: 'ex_elev_pernas_suspenso', name: 'Elevação de Pernas Suspenso', primary: 'abdomen', secondary: [], equipment: 'Barra fixa', performed: false },
  { id: 'ex_elev_joelhos', name: 'Elevação de Joelhos', primary: 'abdomen', secondary: [], equipment: 'Barra fixa', performed: false },
  { id: 'ex_prancha', name: 'Prancha', primary: 'abdomen', secondary: ['gluteos', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_abd_bicicleta', name: 'Abdominal Bicicleta', primary: 'abdomen', secondary: [], equipment: 'Peso corporal', notes: 'Oblíquos e reto abdominal', performed: false },
];

type SessionExTuple = [exerciseId: string, sets: number, repRange: string, restSec: number, notes?: string];

interface PlanSeed {
  id: string;
  name: string;
  subtitle: string;
  active: boolean;
  sessions: Array<{
    id: string;
    name: string;
    subtitle: string;
    color: string;
    exercises: SessionExTuple[];
  }>;
  weekSchedule: Record<string, string | null>;
}

const REAL_PLANS: PlanSeed[] = [
  // 1. Current split — Upper / Lower (Dez 2026)
  {
    id: 'wp_ul_atual',
    name: 'Upper / Lower (Atual — Dez 2026)',
    subtitle: 'Divisão atual de 4 sessões semanais (Hevy)',
    active: true,
    sessions: [
      {
        id: 'ws_ul_u1',
        name: 'Upper 1',
        subtitle: 'Costas + Peito inclinado + Ombros + Braços (18 séries)',
        color: '#1a73e8',
        exercises: [
          ['ex_remada_barra_t_apoio', 2, '6-10', 120, 'Chest Supported T-Bar Row'],
          ['ex_puxada_polia_uni', 2, '8-12', 90],
          ['ex_puxada_alta_cabo', 2, '8-12', 90, 'Lat Pulldown (Cable)'],
          ['ex_supino_inclinado_halter', 2, '6-10', 120, 'Incline Bench Press (Dumbbell)'],
          ['ex_voador_pec_deck', 2, '8-12', 75, 'Butterfly (Pec Deck)'],
          ['ex_elev_lateral_sentado', 3, '10-15', 60, 'Seated Lateral Raise (Dumbbell)'],
          ['ex_triceps_polia_uni', 2, '8-12', 75, 'Single Arm Triceps Pushdown (Cable)'],
          ['ex_rosca_scott_barra', 2, '8-12', 75, 'Preacher Curl (Barbell)'],
          ['ex_rosca_invertida_barra', 1, '10-15', 60, 'Reverse Curl (Barbell)'],
        ],
      },
      {
        id: 'ws_ul_l1',
        name: 'Lower 1',
        subtitle: 'Posterior + Quadríceps + Glúteo + Panturrilha + Core (17 séries)',
        color: '#0b8043',
        exercises: [
          ['ex_cadeira_flexora', 3, '8-12', 90, 'Seated Leg Curl (Machine)'],
          ['ex_cadeira_adutora', 2, '10-15', 60, 'Hip Adduction (Machine)'],
          ['ex_agachamento_smith', 2, '6-10', 150, 'Squat (Smith Machine)'],
          ['ex_panturrilha_pe_uni_barra', 3, '10-15', 60, 'Single Leg Standing Calf Raise (Barbell)'],
          ['ex_elevacao_pelvica_barra', 2, '8-12', 120, 'Hip Thrust (Barbell)'],
          ['ex_cadeira_extensora_uni', 2, '10-12', 75, 'Single Leg Extensions'],
          ['ex_cable_crunch', 3, '10-15', 60],
        ],
      },
      {
        id: 'ws_ul_u2',
        name: 'Upper 2',
        subtitle: 'Peito reto + Ombros + Costas + Braços (17 séries)',
        color: '#7c3aed',
        exercises: [
          ['ex_supino_reto_halter', 3, '6-10', 120, 'Bench Press (Dumbbell)'],
          ['ex_desenv_ombros_halter', 2, '6-10', 90, 'Shoulder Press (Dumbbell)'],
          ['ex_puxada_alta_fechada', 2, '8-12', 90, 'Lat Pulldown - Close Grip (Cable)'],
          ['ex_remada_iso_lat', 2, '8-12', 90, 'Iso-Lateral Row (Machine)'],
          ['ex_remada_serrote', 2, '8-12', 90, 'Dumbbell Row'],
          ['ex_elev_lateral_uni_cabo', 2, '10-15', 60, 'Single Arm Lateral Raise (Cable)'],
          ['ex_triceps_acima_cabeca_cabo', 2, '8-12', 75, 'Overhead Triceps Extension (Cable)'],
          ['ex_rosca_direta_halter', 2, '8-12', 75, 'Bicep Curl (Dumbbell)'],
        ],
      },
      {
        id: 'ws_ul_l2',
        name: 'Lower 2',
        subtitle: 'RDL + Panturrilha + Leg Press + Posterior + Abdutor + Core (15 séries)',
        color: '#e67c00',
        exercises: [
          ['ex_rdl_barra', 2, '6-10', 150, 'Romanian Deadlift (Barbell)'],
          ['ex_panturrilha_leg', 3, '10-15', 60, 'Calf Press (Machine)'],
          ['ex_leg_press_45', 2, '8-12', 120, 'Leg Press (Machine)'],
          ['ex_mesa_flexora', 2, '8-12', 90, 'Lying Leg Curl (Machine)'],
          ['ex_cadeira_abdutora', 2, '10-15', 60, 'Hip Abduction (Machine)'],
          ['ex_cadeira_extensora', 1, '10-15', 75, 'Leg Extension (Machine)'],
          ['ex_decline_crunch', 3, '10-15', 60, 'Decline Crunch (Weighted)'],
        ],
      },
    ],
    weekSchedule: {
      seg: 'ws_ul_u1',
      ter: 'ws_ul_l1',
      qua: null,
      qui: 'ws_ul_u2',
      sex: 'ws_ul_l2',
      sab: null,
      dom: null,
    },
  },

  // 2. PPL + Upper — November 22, 2026 (4 sessions: Pull+Ham, Push, Legs Quad, Upper)
  {
    id: 'wp_ppl_upper_nov26',
    name: 'PPL + Upper (Nov 2026)',
    subtitle: '4 sessões: Pull + Hamstrings, Push, Legs (Quad) e Upper — 14 séries diretas de costas',
    active: false,
    sessions: [
      {
        id: 'ws_pplu26_pull',
        name: 'Pull + Hamstrings',
        subtitle: 'Costas + Posterior de coxa + Panturrilha sentado (17 séries)',
        color: '#00897b',
        exercises: [
          ['ex_puxada_alta_cabo', 3, '8-12', 120, 'Wide-grip pulldown'],
          ['ex_remada_barra_t_apoio', 2, '6-10', 120, 'Chest-supported T-bar row'],
          ['ex_kelso_shrug', 2, '8-12', 90, 'Kelso shrug'],
          ['ex_puxada_polia_uni', 2, '8-12', 90, 'Unilateral high-cable pulldown'],
          ['ex_rdl_barra', 2, '6-10', 150, 'Romanian deadlift'],
          ['ex_cadeira_flexora', 3, '8-12', 90, 'Leg curl'],
          ['ex_panturrilha_sentado_elev', 3, '10-15', 60, 'Seated calf raise'],
        ],
      },
      {
        id: 'ws_pplu26_push',
        name: 'Push',
        subtitle: 'Peito + Ombros + Bíceps alternado + Tríceps unilateral (13 séries)',
        color: '#1a73e8',
        exercises: [
          ['ex_supino_reto_barra', 2, '6-10', 120, 'Flat bench press'],
          ['ex_desenv_ombros_halter', 2, '6-10', 90, 'Overhead press'],
          ['ex_voador_pec_deck', 2, '8-12', 75, 'Pec deck / fly'],
          ['ex_crucifixo_baixo_polia', 1, '10-12', 75, 'Incline fly'],
          ['ex_elev_lateral_halter', 2, '10-15', 60, 'Lateral raise'],
          ['ex_rosca_direta_halter', 2, '8-12', 75, 'Alternating dumbbell curl'],
          ['ex_triceps_polia_uni', 2, '8-12', 75, 'Unilateral triceps pushdown'],
        ],
      },
      {
        id: 'ws_pplu26_legs',
        name: 'Legs (Quad focus)',
        subtitle: 'Ênfase em quadríceps + adutor/abdutor + panturrilha (15 séries)',
        color: '#0b8043',
        exercises: [
          ['ex_agachamento_hack', 2, '6-10', 150, 'Hack squat'],
          ['ex_cadeira_flexora', 2, '8-12', 90, 'Leg curl'],
          ['ex_leg_press_45', 2, '8-12', 120, 'Leg press'],
          ['ex_cadeira_extensora', 2, '10-12', 75, 'Leg extension'],
          ['ex_cadeira_adutora', 2, '10-15', 60, 'Hip adduction'],
          ['ex_cadeira_abdutora', 2, '10-15', 60, 'Hip abduction'],
          ['ex_panturrilha_pe_uni_maq', 3, '10-15', 60, 'Calf raise'],
        ],
      },
      {
        id: 'ws_pplu26_upper',
        name: 'Upper',
        subtitle: 'Costas + Peito inclinado/crossover + Ombro + Scott & Testa (16 séries)',
        color: '#7c3aed',
        exercises: [
          ['ex_remada_iso_lat', 2, '8-12', 90, 'Low row (upper-back focus)'],
          ['ex_puxador_frente_triangulo', 3, '8-12', 120, 'Triangle-grip pulldown'],
          ['ex_supino_inclinado_halter', 2, '6-10', 120, 'Incline bench press'],
          ['ex_crucifixo_polia', 2, '10-12', 75, 'Cable crossover'],
          ['ex_elev_lateral_cabo', 3, '10-15', 60, 'Lateral raise'],
          ['ex_rosca_scott_barra', 2, '8-12', 75, 'Preacher curl (Scott)'],
          ['ex_triceps_testa_barra', 2, '8-12', 75, 'Skullcrusher'],
        ],
      },
    ],
    weekSchedule: {
      seg: 'ws_pplu26_pull',
      ter: 'ws_pplu26_push',
      qua: null,
      qui: 'ws_pplu26_legs',
      sex: 'ws_pplu26_upper',
      sab: null,
      dom: null,
    },
  },

  // 3. Upper / Lower — Back Specialization (Nov 28, 2026)
  {
    id: 'wp_ul_back_spec',
    name: 'Upper / Lower — Especialização Costas (Nov 2026)',
    subtitle: 'Planejamento de 28/Nov: 63 séries totais, 12 séries diretas de costas',
    active: false,
    sessions: [
      {
        id: 'ws_ulbs_u1',
        name: 'Upper 1',
        subtitle: 'Costas + Inclinado máquina + Pec Deck + Braços (17 séries)',
        color: '#00897b',
        exercises: [
          ['ex_puxada_alta_cabo', 2, '8-12', 120, 'Wide-grip pulldown'],
          ['ex_puxada_uni', 2, '8-12', 90, 'Unilateral machine pulldown'],
          ['ex_remada_barra_t_apoio', 2, '6-10', 120, 'Chest-supported T-bar row'],
          ['ex_supino_inclinado_maq', 3, '6-10', 120, 'Incline machine chest press'],
          ['ex_voador_pec_deck', 2, '8-12', 75, 'Pec deck'],
          ['ex_elev_lateral_cabo', 2, '10-15', 60, 'Cable lateral raise'],
          ['ex_rosca_direta_halter', 2, '8-12', 75, 'Alternating dumbbell curl'],
          ['ex_triceps_testa_barra', 2, '8-12', 75, 'Skullcrusher'],
        ],
      },
      {
        id: 'ws_ulbs_l1',
        name: 'Lower 1',
        subtitle: 'Hack + Flexora + Extensora + Adutor + Panturrilha + Core (14 séries)',
        color: '#0b8043',
        exercises: [
          ['ex_agachamento_hack', 2, '6-10', 150, 'Hack squat'],
          ['ex_cadeira_flexora', 3, '8-12', 90, 'Seated leg curl'],
          ['ex_cadeira_extensora', 2, '10-12', 75, 'Leg extension'],
          ['ex_cadeira_adutora', 2, '10-15', 60, 'Hip adduction'],
          ['ex_panturrilha_pe_uni_maq', 3, '10-15', 60, 'Standing calf raise'],
          ['ex_abd_polia_corda', 2, '10-15', 60, 'Abdominal crunch'],
        ],
      },
      {
        id: 'ws_ulbs_u2',
        name: 'Upper 2',
        subtitle: 'Triângulo + Low row + Remada aberta + Smith reto + Ombro/Braços (17 séries)',
        color: '#1a73e8',
        exercises: [
          ['ex_puxador_frente_triangulo', 2, '8-12', 120, 'Triangle-grip pulldown'],
          ['ex_remada_iso_lat', 2, '8-12', 90, 'Iso-lateral low row'],
          ['ex_remo_sentado_maq', 2, '8-12', 90, 'Wide-grip seated row'],
          ['ex_supino_reto_smith', 3, '6-10', 120, 'Flat Smith bench press'],
          ['ex_desenv_ombros_maq', 2, '6-10', 90, 'Machine shoulder press'],
          ['ex_elev_lateral_halter', 2, '10-15', 60, 'Dumbbell lateral raise'],
          ['ex_rosca_cabo', 2, '8-12', 75, 'Cable biceps curl'],
          ['ex_triceps_polia_uni', 2, '8-12', 75, 'Single-arm triceps pushdown'],
        ],
      },
      {
        id: 'ws_ulbs_l2',
        name: 'Lower 2',
        subtitle: 'RDL + Leg Articulado + Mesa flexora + Extensora + Abdutor + Core (15 séries)',
        color: '#e67c00',
        exercises: [
          ['ex_rdl_barra', 2, '6-10', 150, 'Barbell Romanian deadlift'],
          ['ex_leg_press_articulado', 2, '8-12', 120, 'Articulated leg press'],
          ['ex_mesa_flexora', 2, '8-12', 90, 'Lying leg curl'],
          ['ex_cadeira_extensora', 2, '10-12', 75, 'Leg extension'],
          ['ex_cadeira_abdutora', 2, '10-15', 60, 'Hip abduction'],
          ['ex_panturrilha_leg', 3, '10-15', 60, 'Leg-press calf raise'],
          ['ex_abd_polia_corda', 2, '10-15', 60, 'Abdominal crunch'],
        ],
      },
    ],
    weekSchedule: {
      seg: 'ws_ulbs_u1',
      ter: 'ws_ulbs_l1',
      qua: null,
      qui: 'ws_ulbs_u2',
      sex: 'ws_ulbs_l2',
      sab: null,
      dom: null,
    },
  },

  // 4. Upper / Lower — Variação Aielo
  {
    id: 'wp_ul_aielo',
    name: 'Upper / Lower — Variação Aielo',
    subtitle: 'Baixo volume / alta intensidade com progressão de carga (4-10 reps)',
    active: false,
    sessions: [
      {
        id: 'ws_aielo_a1',
        name: 'A1 – Upper 1',
        subtitle: 'Alta intensidade em compostos + ombro/braços (19 séries)',
        color: '#1a73e8',
        exercises: [
          ['ex_desenv_ombros_maq', 3, '4-6', 150, 'Máquina ou livre — falha técnica nas três'],
          ['ex_remada_curvada_barra', 2, '6-8', 150, 'Movimento explosivo, foco na contração upperback'],
          ['ex_puxador_frente_triangulo', 3, '6-8', 120, 'Falha técnica nas três'],
          ['ex_supino_sentado_maq', 3, '4-6', 150, 'Supino reto máquina — 1-2 na reserva nas 3 séries'],
          ['ex_elev_lateral_uni_cabo', 3, '8-10', 60, 'Falha técnica nas três'],
          ['ex_paralelas', 2, '4-7', 120, 'Paralela livre — falha técnica nas duas'],
          ['ex_rosca_cabo', 3, '8-10', 75, 'Rosca direta polia — falha total na terceira'],
        ],
      },
      {
        id: 'ws_aielo_b1',
        name: 'B1 – Lower 1',
        subtitle: 'Ênfase em quadríceps + mesa flexora (9 séries)',
        color: '#0b8043',
        exercises: [
          ['ex_agachamento_smith', 2, '4-6', 180, 'Falha técnica nas duas'],
          ['ex_leg_press_45', 3, '4-6', 150, 'Falha técnica nas três'],
          ['ex_cadeira_extensora', 2, '5-9', 90, 'Falha total nas duas; se não der carga fazer unilateral'],
          ['ex_mesa_flexora', 2, '8-10', 90, 'Falha técnica nas duas'],
        ],
      },
      {
        id: 'ws_aielo_a2',
        name: 'A2 – Upper 2',
        subtitle: 'Costas (upper back + dorsal) + Peito inclinado + Braços (13 séries)',
        color: '#7c3aed',
        exercises: [
          ['ex_remada_barra_t_apoio', 2, '5-9', 120, 'Apoio de peito foco upper back — falha técnica na 1ª; total na 2ª'],
          ['ex_remada_uni_polia', 2, '5-9', 90, 'Foco dorsal — falha técnica na 1ª; total na 2ª'],
          ['ex_supino_inclinado_smith', 3, '4-6', 150, 'Falha técnica nas três'],
          ['ex_crucifixo_maq', 2, '5-9', 90, 'Falha técnica na 1ª; total na 2ª'],
          ['ex_triceps_frances_polia', 2, '8-10', 75, 'Falha total na segunda'],
          ['ex_rosca_bayesian_cabo', 2, '8-10', 75, 'Falha total na segunda'],
        ],
      },
      {
        id: 'ws_aielo_b2',
        name: 'B2 – Lower 2',
        subtitle: 'Terra no step + posterior + extensora + adutor/abdutor (9 séries)',
        color: '#e67c00',
        exercises: [
          ['ex_lev_terra_step', 1, '2-4', 240, 'Flutuar entre 80–95% RM'],
          ['ex_cadeira_flexora', 2, '5-9', 90, 'Falha total nas duas'],
          ['ex_cadeira_extensora', 2, '5-12', 90, 'Falha técnica na 1ª; total na 2ª'],
          ['ex_cadeira_adutora', 2, '8-10', 75, 'Falha total na segunda'],
          ['ex_cadeira_abdutora', 2, '8-10', 75, 'Falha total na segunda'],
        ],
      },
    ],
    weekSchedule: {
      seg: 'ws_aielo_a1',
      ter: 'ws_aielo_b1',
      qua: null,
      qui: 'ws_aielo_a2',
      sex: 'ws_aielo_b2',
      sab: null,
      dom: null,
    },
  },
];

/**
 * Popula os 16 grupamentos musculares, o catálogo completo de exercícios (Hevy + adicionais)
 * e os 4 planos de treino reais, vinculando o plano ativo à agenda semanal do calendário.
 */
export function seedWorkouts(db: Db, forceReset = false): boolean {
  const existingMuscles = db.prepare('SELECT COUNT(*) as c FROM muscle_groups').get() as { c: number };
  if (!forceReset && Number(existingMuscles.c) > 0) return false;

  const now = new Date().toISOString();

  withTransaction(db, () => {
    if (forceReset) {
      db.prepare('UPDATE week_plan SET workout_session_id = NULL').run();
      db.prepare('DELETE FROM workout_plan_schedule').run();
      db.prepare('DELETE FROM workout_session_exercises').run();
      db.prepare('DELETE FROM workout_sessions').run();
      db.prepare('DELETE FROM workout_plans').run();
      db.prepare('DELETE FROM exercise_secondary_muscles').run();
      db.prepare('DELETE FROM exercises').run();
      db.prepare('DELETE FROM muscle_groups').run();
    }

    const insMuscle = db.prepare(
      'INSERT OR REPLACE INTO muscle_groups (id, name, region, min_sets, max_sets, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    MUSCLE_GROUPS.forEach((m, idx) => {
      insMuscle.run(m.id, m.name, m.region, m.minSets, m.maxSets, idx);
    });

    const insEx = db.prepare(
      `INSERT OR REPLACE INTO exercises
       (id, name, primary_muscle_id, equipment, base_load_kg, default_sets, rep_range, notes, performed, is_custom)
       VALUES (?, ?, ?, ?, NULL, 2, '6-10', ?, ?, 0)`
    );
    const insSec = db.prepare(
      'INSERT OR REPLACE INTO exercise_secondary_muscles (exercise_id, muscle_group_id, factor) VALUES (?, ?, ?)'
    );

    for (const ex of EXERCISES) {
      insEx.run(ex.id, ex.name, ex.primary, ex.equipment, ex.notes ?? '', ex.performed ? 1 : 0);
      for (const sec of ex.secondary ?? []) {
        insSec.run(ex.id, sec, 0.5);
      }
    }

    const insPlan = db.prepare(
      'INSERT INTO workout_plans (id, name, subtitle, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insSession = db.prepare(
      'INSERT INTO workout_sessions (id, plan_id, name, subtitle, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insSe = db.prepare(
      `INSERT INTO workout_session_exercises
       (id, session_id, exercise_id, sets, rep_range, base_load_kg, rest_seconds, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`
    );
    const insSched = db.prepare(
      'INSERT INTO workout_plan_schedule (plan_id, day_key, session_id) VALUES (?, ?, ?)'
    );

    for (const plan of REAL_PLANS) {
      insPlan.run(plan.id, plan.name, plan.subtitle, plan.active ? 1 : 0, now, now);

      plan.sessions.forEach((s, sIdx) => {
        insSession.run(s.id, plan.id, s.name, s.subtitle, s.color, sIdx);
        s.exercises.forEach(([exId, sets, repRange, rest, notes], eIdx) => {
          insSe.run(`wse_${s.id}_${eIdx}`, s.id, exId, sets, repRange, rest, notes ?? '', eIdx);
        });
      });

      for (const [dayKey, sid] of Object.entries(plan.weekSchedule)) {
        insSched.run(plan.id, dayKey, sid);
        if (plan.active && sid) {
          db.prepare(
            'UPDATE week_plan SET workout_session_id = ? WHERE day_key = ?'
          ).run(sid, dayKey);
        }
      }
    }
  });

  return true;
}

/**
 * Executa o seed de treinos de forma idempotente somente quando `muscle_groups` está vazia.
 */
export function seedWorkoutsIfEmpty(db: Db): boolean {
  return seedWorkouts(db, false);
}

/**
 * Substitui cirurgicamente os splits antigos (`wp_torso_limbs` e `wp_ppl_upper`)
 * pelas versões corretas de novembro/2026 (`wp_ppl_upper_nov26` e `wp_ul_back_spec`),
 * preservando intactos o Upper/Lower atual, a Variação Aielo e o calendário.
 */
export function replaceWrong2024SplitsWithNov2026(db: Db): boolean {
  const hasOld = db
    .prepare("SELECT 1 FROM workout_plans WHERE id IN ('wp_torso_limbs', 'wp_ppl_upper') LIMIT 1")
    .get();
  if (!hasOld) return false;

  const now = new Date().toISOString();
  const targetPlans = REAL_PLANS.filter((p) =>
    p.id === 'wp_ppl_upper_nov26' || p.id === 'wp_ul_back_spec'
  );

  withTransaction(db, () => {
    // Ensure Kelso Shrug exists in exercise catalog
    const kelso = EXERCISES.find((e) => e.id === 'ex_kelso_shrug');
    if (kelso) {
      db.prepare(
        `INSERT OR IGNORE INTO exercises
         (id, name, primary_muscle_id, equipment, base_load_kg, default_sets, rep_range, notes, performed, is_custom)
         VALUES (?, ?, ?, ?, NULL, 2, '8-12', ?, 1, 0)`
      ).run(kelso.id, kelso.name, kelso.primary, kelso.equipment, kelso.notes ?? '');
      for (const sec of kelso.secondary ?? []) {
        db.prepare(
          'INSERT OR IGNORE INTO exercise_secondary_muscles (exercise_id, muscle_group_id, factor) VALUES (?, ?, 0.5)'
        ).run(kelso.id, sec);
      }
    }

    // Remove ONLY the two old splits (keeps wp_ul_atual & wp_ul_aielo untouched)
    db.prepare("DELETE FROM workout_plans WHERE id IN ('wp_torso_limbs', 'wp_ppl_upper')").run();

    const insPlan = db.prepare(
      'INSERT OR REPLACE INTO workout_plans (id, name, subtitle, active, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)'
    );
    const insSession = db.prepare(
      'INSERT OR REPLACE INTO workout_sessions (id, plan_id, name, subtitle, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insSe = db.prepare(
      `INSERT OR REPLACE INTO workout_session_exercises
       (id, session_id, exercise_id, sets, rep_range, base_load_kg, rest_seconds, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?)`
    );
    const insSched = db.prepare(
      'INSERT OR REPLACE INTO workout_plan_schedule (plan_id, day_key, session_id) VALUES (?, ?, ?)'
    );

    for (const plan of targetPlans) {
      insPlan.run(plan.id, plan.name, plan.subtitle, now, now);
      plan.sessions.forEach((s, sIdx) => {
        insSession.run(s.id, plan.id, s.name, s.subtitle, s.color, sIdx);
        s.exercises.forEach(([exId, sets, repRange, rest, notes], eIdx) => {
          insSe.run(`wse_${s.id}_${eIdx}`, s.id, exId, sets, repRange, rest, notes ?? '', eIdx);
        });
      });
      for (const [dayKey, sid] of Object.entries(plan.weekSchedule)) {
        insSched.run(plan.id, dayKey, sid);
      }
    }
  });

  return true;
}
