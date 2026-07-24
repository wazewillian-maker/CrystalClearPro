export type ClientPlan = "monthly" | "biweekly" | "weekly" | "daily" | "one-time";

export type ClientFrequency = "once" | "twice" | "three-times" | "daily" | "custom";

export type WeekDay =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type Client = {
  id: string;
  piscinaId?: string;
  poolName?: string;
  name: string;
  phone: string;
  email?: string;
  city: string;
  neighborhood: string;
  address: string;
  poolType?: string;
  referencePhotoUri?: string;
  liters?: number;
  notes: string;
  poolNotes?: string;
  plan: ClientPlan;
  frequency: ClientFrequency;
  weekDays: WeekDay[];
  valorMensal: number;
  diaVencimento: number;
  diasAtendimento?: WeekDay[];
  frequenciaSemanal?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  diaMesAtendimento?: number;
  dataAtendimentoAvulso?: string;
};

export type ClientFormData = Omit<Client, "id">;

export const clientPlanLabels: Record<ClientPlan, string> = {
  biweekly: "Quinzenal",
  daily: "Todo dia",
  monthly: "Mensal",
  "one-time": "Avulso",
  weekly: "Semanal",
};

export const clientFrequencyLabels: Record<ClientFrequency, string> = {
  once: "1 vez por semana",
  twice: "2 vezes por semana",
  "three-times": "3 vezes por semana",
  daily: "Todos os dias",
  custom: "Personalizado",
};

export const weekDayLabels: Record<WeekDay, string> = {
  monday: "Segunda",
  tuesday: "Terca",
  wednesday: "Quarta",
  thursday: "Quinta",
  friday: "Sexta",
  saturday: "Sabado",
  sunday: "Domingo",
};
