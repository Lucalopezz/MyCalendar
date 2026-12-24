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
  { id: 'peito', name: 'Peito', region: 'upper', minSets: 10, maxSets: 20 },
  { id: 'dorsais', name: 'Dorsais (Lats)', region: 'upper', minSets: 10, maxSets: 18 },
  { id: 'upper_back', name: 'Upper Back / Trapézio', region: 'upper', minSets: 8, maxSets: 16 },
  { id: 'deltoide_anterior', name: 'Deltóide Anterior', region: 'upper', minSets: 4, maxSets: 12 },
  { id: 'deltoide_lateral', name: 'Deltóide Lateral', region: 'upper', minSets: 10, maxSets: 20 },
  { id: 'deltoide_posterior', name: 'Deltóide Posterior', region: 'upper', minSets: 8, maxSets: 16 },
  { id: 'biceps', name: 'Bíceps', region: 'upper', minSets: 8, maxSets: 16 },
  { id: 'triceps', name: 'Tríceps', region: 'upper', minSets: 8, maxSets: 16 },
  { id: 'antebraco', name: 'Antebraço', region: 'upper', minSets: 4, maxSets: 12 },
  { id: 'quadriceps', name: 'Quadríceps', region: 'lower', minSets: 10, maxSets: 18 },
  { id: 'posterior', name: 'Posterior de Coxa', region: 'lower', minSets: 8, maxSets: 16 },
  { id: 'gluteos', name: 'Glúteos', region: 'lower', minSets: 6, maxSets: 14 },
  { id: 'adutores', name: 'Adutores', region: 'lower', minSets: 4, maxSets: 10 },
  { id: 'panturrilha', name: 'Panturrilha', region: 'lower', minSets: 8, maxSets: 16 },
  { id: 'abdomen', name: 'Abdômen / Core', region: 'core', minSets: 6, maxSets: 14 },
  { id: 'lombar', name: 'Lombar / Eretores', region: 'core', minSets: 4, maxSets: 10 },
];

const EXERCISES: ExerciseSeed[] = [
  // =========================================================================
  // 1. EXERCISES ALREADY PERFORMED (Hevy history & saved routines)
  // =========================================================================
  // Chest (11)
  { id: 'ex_supino_reto_barra', name: 'Supino Reto (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', performed: true },
  { id: 'ex_supino_reto_smith', name: 'Supino Reto (Smith)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Smith', performed: true },
  { id: 'ex_supino_reto_halter', name: 'Supino Reto (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', performed: true },
  { id: 'ex_supino_inclinado_barra', name: 'Supino Inclinado (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_inclinado_halter', name: 'Supino Inclinado (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_inclinado_maq', name: 'Supino Inclinado (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', notes: 'Ênfase em peitoral superior', performed: true },
  { id: 'ex_supino_sentado_maq', name: 'Supino Sentado (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_voador_pec_deck', name: 'Voador / Pec Deck', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_crucifixo_maq', name: 'Crucifixo (Máquina)', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Máquina', performed: true },
  { id: 'ex_crucifixo_polia', name: 'Crucifixo na Polia', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_crucifixo_baixo_polia', name: 'Crucifixo Baixo na Polia', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Polia / Cabo', notes: 'Ênfase em peitoral superior', performed: true },

  // Back (15)
  { id: 'ex_puxada_alta_cabo', name: 'Puxada Alta (Cabo)', primary: 'dorsais', secondary: ['biceps', 'upper_back', 'antebraco'], equipment: 'Cabo', performed: true },
  { id: 'ex_puxada_alta_fechada', name: 'Puxada Alta - Pegada Fechada', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_puxada_alta_polia', name: 'Puxada Alta na Polia', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_puxada_polia_uni', name: 'Puxada Polia Unilateral', primary: 'dorsais', secondary: ['biceps'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_puxada_uni', name: 'Puxada Unilateral', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Máquina / Cabo', performed: true },
  { id: 'ex_remada_serrote', name: 'Remada Serrote (Halter)', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Halter', performed: true },
  { id: 'ex_remada_uni_polia', name: 'Remada Unilateral na Polia', primary: 'dorsais', secondary: ['biceps', 'upper_back'], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_remada_barra_t', name: 'Remada na Barra T', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Barra T', performed: true },
  { id: 'ex_remada_barra_t_apoio', name: 'Remada na Barra T com Apoio no Peito', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'antebraco'], equipment: 'Máquina', performed: true },
  { id: 'ex_remada_inclinada_apoio', name: 'Remada Inclinada com Apoio no Peito', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Halter / Banco', performed: true },
  { id: 'ex_remada_iso_lat', name: 'Remada Iso-Lateral (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remada_alta_iso_lat', name: 'Remada Alta Iso-Lateral (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remo_sentado_maq', name: 'Remo Sentado (Máquina)', primary: 'upper_back', secondary: ['dorsais', 'biceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_remadas_dobradas_barra', name: 'Remadas Dobradas (Barra)', primary: 'upper_back', secondary: ['dorsais', 'biceps', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_puxada_bracos_esticados', name: 'Puxada com Braços Esticados (Corda)', primary: 'dorsais', secondary: ['triceps'], equipment: 'Cabo / Corda', performed: true },

  // Shoulders (8)
  { id: 'ex_desenv_ombros_halter', name: 'Desenvolvimento de Ombros (Halter)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Halter', performed: true },
  { id: 'ex_desenv_ombros_maq', name: 'Desenvolvimento de Ombros (Máquina)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_desenv_ombros_anilhas', name: 'Desenvolvimento de Ombros (Máquina de Anilhas)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Máquina', performed: true },
  { id: 'ex_elev_lateral_halter', name: 'Elevação Lateral (Halter)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Halter', performed: true },
  { id: 'ex_elev_lateral_cabo', name: 'Elevação Lateral (Cabo)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_elev_lateral_uni_cabo', name: 'Elevação Lateral Unilateral (Cabo)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Cabo', performed: true },
  { id: 'ex_elev_lateral_sentado', name: 'Elevação Lateral Sentado (Halter)', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Halter', performed: true },
  { id: 'ex_elev_frontal_cabo', name: 'Elevação Frontal (Cabo)', primary: 'deltoide_anterior', secondary: ['peito'], equipment: 'Cabo', performed: true },

  // Biceps and forearms (8)
  { id: 'ex_rosca_direta_halter', name: 'Rosca Direta (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Trabalha braquial e antebraço como sinergistas', performed: true },
  { id: 'ex_rosca_inclinada_halter', name: 'Rosca Inclinada (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Ênfase em alongamento da cabeça longa', performed: true },
  { id: 'ex_rosca_scott_barra', name: 'Rosca Scott (Barra)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Barra', performed: true },
  { id: 'ex_rosca_scott_maq', name: 'Rosca Scott (Máquina)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Máquina', performed: true },
  { id: 'ex_rosca_invertida_barra', name: 'Rosca Invertida (Barra)', primary: 'antebraco', secondary: ['biceps'], equipment: 'Barra', notes: 'Ênfase em braquiorradial', performed: true },
  { id: 'ex_rosca_punho_halter', name: 'Rosca de Punho (Halter)', primary: 'antebraco', secondary: [], equipment: 'Halter', notes: 'Flexores de punho e dedos', performed: true },
  { id: 'ex_extensao_punho_barra', name: 'Extensão de Punho (Barra)', primary: 'antebraco', secondary: [], equipment: 'Barra', notes: 'Extensores de punho', performed: true },
  { id: 'ex_flexao_punho_invertida', name: 'Flexão de Punho Invertida (Barra)', primary: 'antebraco', secondary: [], equipment: 'Barra', notes: 'Extensores de punho', performed: true },

  // Triceps (5)
  { id: 'ex_triceps_acima_cabeca_cabo', name: 'Extensão de Tríceps Acima da Cabeça (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_triceps_polia_uni', name: 'Tríceps na Polia Unilateral (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_ext_triceps_uni_cabo', name: 'Extensão de Tríceps Unilateral (Cabo)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: true },
  { id: 'ex_ext_triceps_polia', name: 'Extensão de Tríceps na Polia', primary: 'triceps', secondary: [], equipment: 'Polia / Cabo', performed: true },
  { id: 'ex_triceps_testa_barra', name: 'Tríceps Testa (Barra)', primary: 'triceps', secondary: [], equipment: 'Barra', performed: true },

  // Quadriceps (7)
  { id: 'ex_agachamento_hack', name: 'Agachamento Hack (Máquina)', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Máquina', performed: true },
  { id: 'ex_agachamento_smith', name: 'Agachamento (Smith)', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Smith', performed: true },
  { id: 'ex_leg_press_45', name: 'Leg Press 45º', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_leg_press_uni', name: 'Leg Press Unilateral (Máquina)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_leg_press_articulado', name: 'Leg Press Articulado', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_extensora', name: 'Cadeira Extensora (Máquina)', primary: 'quadriceps', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_extensora_uni', name: 'Cadeira Extensora Unilateral (Máquina)', primary: 'quadriceps', secondary: [], equipment: 'Máquina', performed: true },

  // Hamstrings and glutes (7)
  { id: 'ex_rdl_barra', name: 'Levantamento Terra Romeno (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_stiff_barra', name: 'Stiff (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: true },
  { id: 'ex_mesa_flexora', name: 'Mesa Flexora (Máquina)', primary: 'posterior', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_cadeira_flexora', name: 'Cadeira Flexora (Máquina)', primary: 'posterior', secondary: [], equipment: 'Máquina', performed: true },
  { id: 'ex_flexao_pernas_pe', name: 'Flexão de Pernas em Pé', primary: 'posterior', secondary: ['panturrilha'], equipment: 'Máquina', performed: true },
  { id: 'ex_elevacao_pelvica_barra', name: 'Elevação Pélvica (Barra)', primary: 'gluteos', secondary: ['posterior'], equipment: 'Barra', performed: true },
  { id: 'ex_cadeira_abdutora', name: 'Cadeira Abdutora (Máquina)', primary: 'gluteos', secondary: [], equipment: 'Máquina', notes: 'Glúteo médio e mínimo', performed: true },

  // Adductors (1)
  { id: 'ex_cadeira_adutora', name: 'Cadeira Adutora (Máquina)', primary: 'adutores', secondary: [], equipment: 'Máquina', performed: true },

  // Calves (6)
  { id: 'ex_panturrilha_leg', name: 'Panturrilha no Leg Press', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_leg_45', name: 'Panturrilha no Leg Press 45º', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_pe_uni_barra', name: 'Panturrilha em Pé Unilateral (Barra)', primary: 'panturrilha', secondary: [], equipment: 'Barra', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_pe_uni_maq', name: 'Panturrilha em Pé Unilateral (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_ext_panturrilha_maq', name: 'Extensão de Panturrilha (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Gastrocnêmio e sóleo', performed: true },
  { id: 'ex_panturrilha_sentado_elev', name: 'Elevação de Panturrilha Sentado (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Ênfase em sóleo', performed: true },

  // Abdominals (2)
  { id: 'ex_abd_polia_corda', name: 'Abdominal na Polia (Corda)', primary: 'abdomen', secondary: [], equipment: 'Cabo / Corda', notes: 'Reto abdominal e oblíquos', performed: true },
  { id: 'ex_cable_crunch', name: 'Cable Crunch', primary: 'abdomen', secondary: [], equipment: 'Cabo / Corda', notes: 'Reto abdominal e oblíquos', performed: true },

  // =========================================================================
  // 2. ADDITIONAL EXERCISES TO CONSIDER
  // =========================================================================
  // Chest (6)
  { id: 'ex_chest_press_maq', name: 'Chest Press (Máquina)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Máquina', performed: false },
  { id: 'ex_supino_declinado_barra', name: 'Supino Declinado (Barra)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Barra', performed: false },
  { id: 'ex_supino_declinado_halter', name: 'Supino Declinado (Halter)', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Halter', performed: false },
  { id: 'ex_crossover_alto_baixo', name: 'Crossover Alto para Baixo', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Cabo', performed: false },
  { id: 'ex_crossover_baixo_cima', name: 'Crossover Baixo para Cima', primary: 'peito', secondary: ['deltoide_anterior'], equipment: 'Cabo', notes: 'Ênfase em peitoral superior', performed: false },
  { id: 'ex_flexao_braco', name: 'Flexão de Braço', primary: 'peito', secondary: ['triceps', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },

  // Back (11)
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

  // Shoulders (6)
  { id: 'ex_arnold_press', name: 'Arnold Press', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Halter', performed: false },
  { id: 'ex_desenv_militar_barra', name: 'Desenvolvimento Militar (Barra)', primary: 'deltoide_anterior', secondary: ['deltoide_lateral', 'triceps'], equipment: 'Barra', performed: false },
  { id: 'ex_elev_lateral_maq', name: 'Elevação Lateral na Máquina', primary: 'deltoide_lateral', secondary: ['upper_back'], equipment: 'Máquina', performed: false },
  { id: 'ex_crucifixo_inverso_maq', name: 'Crucifixo Inverso (Máquina)', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Máquina', performed: false },
  { id: 'ex_crucifixo_inverso_cabo', name: 'Crucifixo Inverso (Cabo)', primary: 'deltoide_posterior', secondary: ['upper_back'], equipment: 'Cabo', performed: false },
  { id: 'ex_remada_alta_barra', name: 'Remada Alta (Barra)', primary: 'upper_back', secondary: ['deltoide_lateral'], equipment: 'Barra', notes: 'Trapézio superior e deltóide lateral', performed: false },

  // Biceps and forearms (7)
  { id: 'ex_rosca_martelo_halter', name: 'Rosca Martelo (Halter)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', notes: 'Foco em braquial e braquiorradial', performed: false },
  { id: 'ex_rosca_martelo_corda', name: 'Rosca Martelo na Corda', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo / Corda', notes: 'Foco em braquial e braquiorradial', performed: false },
  { id: 'ex_rosca_bayesian_cabo', name: 'Rosca Bayesian (Cabo)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo', performed: false },
  { id: 'ex_rosca_concentrada', name: 'Rosca Concentrada', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', performed: false },
  { id: 'ex_rosca_direta_barra', name: 'Rosca Direta (Barra)', primary: 'biceps', secondary: ['antebraco'], equipment: 'Barra', performed: false },
  { id: 'ex_rosca_cabo', name: 'Rosca no Cabo', primary: 'biceps', secondary: ['antebraco'], equipment: 'Cabo', performed: false },
  { id: 'ex_rosca_zottman', name: 'Rosca Zottman', primary: 'biceps', secondary: ['antebraco'], equipment: 'Halter', performed: false },

  // Triceps (6)
  { id: 'ex_triceps_pushdown_barra', name: 'Triceps Pushdown (Barra)', primary: 'triceps', secondary: [], equipment: 'Cabo', performed: false },
  { id: 'ex_triceps_pushdown_corda', name: 'Triceps Pushdown (Corda)', primary: 'triceps', secondary: [], equipment: 'Cabo / Corda', performed: false },
  { id: 'ex_triceps_frances_halter', name: 'Triceps Francês (Halter)', primary: 'triceps', secondary: [], equipment: 'Halter', performed: false },
  { id: 'ex_triceps_testa_halter', name: 'Triceps Testa (Halter)', primary: 'triceps', secondary: [], equipment: 'Halter', performed: false },
  { id: 'ex_paralelas', name: 'Paralelas', primary: 'triceps', secondary: ['peito', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_supino_fechado', name: 'Supino Fechado', primary: 'triceps', secondary: ['peito', 'deltoide_anterior'], equipment: 'Barra', performed: false },

  // Quadriceps (6)
  { id: 'ex_agachamento_livre', name: 'Agachamento Livre', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Barra', performed: false },
  { id: 'ex_agachamento_frontal', name: 'Agachamento Frontal', primary: 'quadriceps', secondary: ['gluteos', 'abdomen'], equipment: 'Barra', performed: false },
  { id: 'ex_bulgarian_split_squat', name: 'Bulgarian Split Squat', primary: 'quadriceps', secondary: ['gluteos', 'adutores'], equipment: 'Halter', performed: false },
  { id: 'ex_afundo_halter', name: 'Afundo (Halter)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Halter', performed: false },
  { id: 'ex_passada_halter', name: 'Passada (Halter)', primary: 'quadriceps', secondary: ['gluteos'], equipment: 'Halter', performed: false },
  { id: 'ex_sissy_squat', name: 'Sissy Squat', primary: 'quadriceps', secondary: [], equipment: 'Peso corporal', performed: false },

  // Hamstrings and glutes (7)
  { id: 'ex_nordic_curl', name: 'Nordic Curl', primary: 'posterior', secondary: ['panturrilha'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_glute_ham_raise', name: 'Glute Ham Raise', primary: 'posterior', secondary: ['gluteos'], equipment: 'Máquina', performed: false },
  { id: 'ex_flexora_nordica_assistida', name: 'Flexora Nórdica Assistida', primary: 'posterior', secondary: ['gluteos'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_good_morning_barra', name: 'Good Morning (Barra)', primary: 'posterior', secondary: ['gluteos', 'lombar'], equipment: 'Barra', performed: false },
  { id: 'ex_pull_through_cabo', name: 'Pull Through (Cabo)', primary: 'gluteos', secondary: ['posterior'], equipment: 'Cabo', performed: false },
  { id: 'ex_coice_polia', name: 'Coice na Polia', primary: 'gluteos', secondary: ['posterior'], equipment: 'Polia / Cabo', performed: false },
  { id: 'ex_reverse_hyper', name: 'Reverse Hyperextension', primary: 'gluteos', secondary: ['posterior', 'lombar'], equipment: 'Máquina', performed: false },

  // Calves (3)
  { id: 'ex_panturrilha_pe_maq', name: 'Panturrilha em Pé (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', performed: false },
  { id: 'ex_panturrilha_sentado_maq', name: 'Panturrilha Sentado (Máquina)', primary: 'panturrilha', secondary: [], equipment: 'Máquina', notes: 'Ênfase em sóleo', performed: false },
  { id: 'ex_panturrilha_uni_leg', name: 'Panturrilha Unilateral no Leg Press', primary: 'panturrilha', secondary: [], equipment: 'Máquina', performed: false },

  // Abdominals (5)
  { id: 'ex_abd_maquina', name: 'Abdominal Máquina', primary: 'abdomen', secondary: [], equipment: 'Máquina', performed: false },
  { id: 'ex_elev_pernas_suspenso', name: 'Elevação de Pernas Suspenso', primary: 'abdomen', secondary: [], equipment: 'Barra fixa', performed: false },
  { id: 'ex_elev_joelhos', name: 'Elevação de Joelhos', primary: 'abdomen', secondary: [], equipment: 'Barra fixa', performed: false },
  { id: 'ex_prancha', name: 'Prancha', primary: 'abdomen', secondary: ['gluteos', 'deltoide_anterior'], equipment: 'Peso corporal', performed: false },
  { id: 'ex_abd_bicicleta', name: 'Abdominal Bicicleta', primary: 'abdomen', secondary: [], equipment: 'Peso corporal', notes: 'Oblíquos e reto abdominal', performed: false },
];

export function seedWorkoutsIfEmpty(db: Db): boolean {
  const existingMuscles = db.prepare('SELECT COUNT(*) as c FROM muscle_groups').get() as { c: number };
  if (Number(existingMuscles.c) > 0) return false;

  const now = new Date().toISOString();

  withTransaction(db, () => {
    const insMuscle = db.prepare(
      'INSERT INTO muscle_groups (id, name, region, min_sets, max_sets, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    MUSCLE_GROUPS.forEach((m, idx) => {
      insMuscle.run(m.id, m.name, m.region, m.minSets, m.maxSets, idx);
    });

    const insEx = db.prepare(
      `INSERT INTO exercises
       (id, name, primary_muscle_id, equipment, base_load_kg, default_sets, rep_range, notes, performed, is_custom)
       VALUES (?, ?, ?, ?, NULL, 3, '8-12', ?, ?, 0)`
    );
    const insSec = db.prepare(
      'INSERT INTO exercise_secondary_muscles (exercise_id, muscle_group_id, factor) VALUES (?, ?, ?)'
    );

    for (const ex of EXERCISES) {
      insEx.run(ex.id, ex.name, ex.primary, ex.equipment, ex.notes ?? '', ex.performed ? 1 : 0);
      for (const sec of ex.secondary ?? []) {
        insSec.run(ex.id, sec, 0.5);
      }
    }

    // Seed two starter plans built from the user's performed exercises for immediate planning & comparison
    const insPlan = db.prepare(
      'INSERT INTO workout_plans (id, name, subtitle, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insSession = db.prepare(
      'INSERT INTO workout_sessions (id, plan_id, name, subtitle, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const insSe = db.prepare(
      `INSERT INTO workout_session_exercises
       (id, session_id, exercise_id, sets, rep_range, base_load_kg, rest_seconds, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, NULL, ?, '', ?)`
    );
    const insSched = db.prepare(
      'INSERT INTO workout_plan_schedule (plan_id, day_key, session_id) VALUES (?, ?, ?)'
    );

    // Plan 1 (Active): Upper / Lower 4x
    insPlan.run('wp_ul4', 'Upper / Lower 4x', 'Equilíbrio de volume semanal em 4 sessões', 1, now, now);
    insSession.run('ws_ul_a', 'wp_ul4', 'Upper A', 'Foco em empurrar + costas + braços', '#1a73e8', 0);
    insSession.run('ws_ul_b', 'wp_ul4', 'Lower A', 'Quadríceps + posterior + panturrilha', '#0b8043', 1);
    insSession.run('ws_ul_c', 'wp_ul4', 'Upper B', 'Foco em costas + inclinado + ombros', '#7c3aed', 2);
    insSession.run('ws_ul_d', 'wp_ul4', 'Lower B', 'Posterior + glúteos + quadríceps', '#e67c00', 3);

    const ulSessions: Record<string, Array<[string, number, string, number]>> = {
      ws_ul_a: [
        ['ex_supino_reto_halter', 3, '6-10', 120],
        ['ex_puxada_alta_cabo', 3, '8-12', 120],
        ['ex_supino_inclinado_maq', 3, '8-12', 90],
        ['ex_remada_barra_t_apoio', 3, '8-12', 90],
        ['ex_elev_lateral_cabo', 4, '12-15', 60],
        ['ex_rosca_inclinada_halter', 3, '8-12', 75],
        ['ex_triceps_acima_cabeca_cabo', 3, '10-12', 75],
      ],
      ws_ul_b: [
        ['ex_agachamento_hack', 3, '6-10', 150],
        ['ex_mesa_flexora', 3, '10-12', 90],
        ['ex_leg_press_45', 3, '10-12', 120],
        ['ex_cadeira_extensora', 3, '12-15', 75],
        ['ex_cadeira_adutora', 3, '12-15', 60],
        ['ex_panturrilha_leg_45', 4, '10-15', 60],
        ['ex_abd_polia_corda', 3, '12-15', 60],
      ],
      ws_ul_c: [
        ['ex_supino_inclinado_halter', 3, '8-10', 120],
        ['ex_remada_iso_lat', 3, '8-12', 120],
        ['ex_voador_pec_deck', 3, '10-15', 75],
        ['ex_puxada_polia_uni', 3, '10-12', 90],
        ['ex_desenv_ombros_maq', 3, '8-12', 90],
        ['ex_elev_lateral_halter', 4, '12-15', 60],
        ['ex_crucifixo_inverso_maq', 3, '12-15', 60],
        ['ex_rosca_scott_maq', 3, '10-12', 75],
        ['ex_ext_triceps_polia', 3, '10-12', 75],
      ],
      ws_ul_d: [
        ['ex_rdl_barra', 3, '6-10', 150],
        ['ex_leg_press_uni', 3, '8-12', 120],
        ['ex_cadeira_flexora', 3, '10-12', 90],
        ['ex_elevacao_pelvica_barra', 3, '8-12', 120],
        ['ex_cadeira_extensora_uni', 3, '12-15', 75],
        ['ex_panturrilha_sentado_elev', 4, '12-15', 60],
        ['ex_cable_crunch', 3, '12-15', 60],
      ],
    };

    for (const [sid, items] of Object.entries(ulSessions)) {
      items.forEach(([exId, sets, repRange, rest], idx) => {
        insSe.run(`wse_${sid}_${idx}`, sid, exId, sets, repRange, rest, idx);
      });
    }

    const ulWeek: Record<string, string | null> = {
      seg: 'ws_ul_a',
      ter: 'ws_ul_b',
      qua: 'ws_ul_c',
      qui: null,
      sex: 'ws_ul_d',
      sab: null,
      dom: null,
    };
    for (const [dayKey, sid] of Object.entries(ulWeek)) {
      insSched.run('wp_ul4', dayKey, sid);
      if (sid) {
        db.prepare('UPDATE week_plan SET workout_session_id = ? WHERE day_key = ? AND workout_session_id IS NULL').run(
          sid,
          dayKey
        );
      }
    }

    // Plan 2 (Comparison): Push / Pull / Legs (PPL)
    insPlan.run('wp_ppl', 'Push / Pull / Legs', 'Divisão clássica para comparação de volume', 0, now, now);
    insSession.run('ws_ppl_push', 'wp_ppl', 'Push (Empurrar)', 'Peito, ombros e tríceps', '#1a73e8', 0);
    insSession.run('ws_ppl_pull', 'wp_ppl', 'Pull (Puxar)', 'Dorsais, upper back, posterior de ombro e bíceps', '#00897b', 1);
    insSession.run('ws_ppl_legs', 'wp_ppl', 'Legs (Pernas)', 'Quadríceps, posterior, glúteos e panturrilha', '#d81b60', 2);

    const pplSessions: Record<string, Array<[string, number, string, number]>> = {
      ws_ppl_push: [
        ['ex_supino_reto_barra', 4, '6-10', 120],
        ['ex_supino_inclinado_halter', 3, '8-12', 90],
        ['ex_voador_pec_deck', 3, '12-15', 75],
        ['ex_desenv_ombros_halter', 3, '8-12', 90],
        ['ex_elev_lateral_cabo', 4, '12-15', 60],
        ['ex_triceps_acima_cabeca_cabo', 3, '10-12', 75],
        ['ex_ext_triceps_polia', 3, '10-15', 60],
      ],
      ws_ppl_pull: [
        ['ex_puxada_alta_cabo', 4, '8-12', 120],
        ['ex_remada_barra_t_apoio', 4, '8-12', 90],
        ['ex_remada_uni_polia', 3, '10-12', 90],
        ['ex_face_pull', 3, '12-15', 60],
        ['ex_rosca_inclinada_halter', 3, '8-12', 75],
        ['ex_rosca_scott_maq', 3, '10-12', 75],
        ['ex_rosca_invertida_barra', 2, '12-15', 60],
      ],
      ws_ppl_legs: [
        ['ex_agachamento_hack', 4, '8-10', 150],
        ['ex_rdl_barra', 4, '6-10', 150],
        ['ex_leg_press_45', 3, '10-12', 120],
        ['ex_cadeira_flexora', 3, '10-12', 90],
        ['ex_cadeira_extensora', 3, '12-15', 75],
        ['ex_panturrilha_leg_45', 4, '12-15', 60],
        ['ex_abd_polia_corda', 3, '12-15', 60],
      ],
    };

    for (const [sid, items] of Object.entries(pplSessions)) {
      items.forEach(([exId, sets, repRange, rest], idx) => {
        insSe.run(`wse_${sid}_${idx}`, sid, exId, sets, repRange, rest, idx);
      });
    }

    const pplWeek: Record<string, string | null> = {
      seg: 'ws_ppl_push',
      ter: 'ws_ppl_pull',
      qua: 'ws_ppl_legs',
      qui: null,
      sex: 'ws_ppl_push',
      sab: 'ws_ppl_pull',
      dom: null,
    };
    for (const [dayKey, sid] of Object.entries(pplWeek)) {
      insSched.run('wp_ppl', dayKey, sid);
    }
  });

  return true;
}
