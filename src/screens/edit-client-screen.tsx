import { useState } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";

import { PrimaryButton } from "../components/primary-button";
import colors from "../theme/colors";
import { weekDayLabels, type Client, type ClientFormData, type WeekDay } from "../types/client";
import type { Employee } from "../types/employee";
import {
  frequenciaSemanalLabels,
  planoAtendimentoLabels,
  type FrequenciaSemanal,
  type Piscina,
  type PlanoAtendimento,
} from "../types/piscina";
import {
  createEditablePoolSchedule,
  getPoolScheduleValidationError,
  type PoolScheduleEdit,
} from "../utils/pool-schedule";

const planOptions: PlanoAtendimento[] = ["mensal", "quinzenal", "semanal", "todo_dia", "avulso"];
const frequencyOptions: FrequenciaSemanal[] = [1, 2, 3, 4, 5, 6, 7];
const weekDayOptions: WeekDay[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

type EditClientScreenProps = {
  client: Client;
  employees?: Employee[];
  onBack: () => void;
  onSave: (client: ClientFormData, poolSchedules: PoolScheduleEdit[]) => Promise<void> | void;
  pools: Piscina[];
};

export function EditClientScreen({ client, employees = [], onBack, onSave, pools }: EditClientScreenProps) {
  const [name, setName] = useState(client.name);
  const [neighborhood, setNeighborhood] = useState(client.neighborhood);
  const [address, setAddress] = useState(client.address);
  const [phone, setPhone] = useState(client.phone);
  const [email, setEmail] = useState(client.email ?? "");
  const [notes, setNotes] = useState(client.notes);
  const [poolSchedules, setPoolSchedules] = useState<Record<string, PoolScheduleEdit>>(
    () => Object.fromEntries(pools.map((pool) => [pool.id, createEditablePoolSchedule(pool)])),
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) {
      setError("Nome e obrigatorio.");
      return;
    }

    for (const pool of pools) {
      const schedule = poolSchedules[pool.id];

      if (!schedule) {
        setError(`Não foi possível carregar a agenda da piscina ${pool.nome}.`);
        return;
      }

      const scheduleError = getPoolScheduleValidationError(schedule, pool.nome);

      if (scheduleError) {
        setError(scheduleError);
        return;
      }
    }

    setError("");
    setSaving(true);

    try {
      await onSave(
        {
          ...client,
          name: name.trim(),
          neighborhood: neighborhood.trim(),
          address: address.trim(),
          phone: phone.trim(),
          email: email.trim(),
          notes: notes.trim(),
        },
        pools.map((pool) => poolSchedules[pool.id]),
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Nao foi possivel salvar as alteracoes.");
    } finally {
      setSaving(false);
    }
  }

  function updatePoolSchedule(poolId: string, update: Partial<PoolScheduleEdit>) {
    setError("");
    setPoolSchedules((current) => ({
      ...current,
      [poolId]: {
        ...current[poolId],
        ...update,
      },
    }));
  }

  function handlePoolPlanChange(poolId: string, plan: PlanoAtendimento) {
    if (plan === "todo_dia") {
      updatePoolSchedule(poolId, {
        diasAtendimento: weekDayOptions,
        frequenciaSemanal: 7,
        planoAtendimento: plan,
      });
      return;
    }

    updatePoolSchedule(poolId, { planoAtendimento: plan });
  }

  function handlePoolFrequencyChange(poolId: string, frequency: FrequenciaSemanal) {
    const currentSchedule = poolSchedules[poolId];
    updatePoolSchedule(poolId, {
      diasAtendimento:
        frequency === 7 ? weekDayOptions : currentSchedule.diasAtendimento.slice(0, frequency),
      frequenciaSemanal: frequency,
    });
  }

  function togglePoolWeekDay(poolId: string, day: WeekDay) {
    const schedule = poolSchedules[poolId];

    if (schedule.planoAtendimento === "todo_dia") {
      return;
    }

    const selectedDays = schedule.diasAtendimento.includes(day)
      ? schedule.diasAtendimento.filter((selectedDay) => selectedDay !== day)
      : schedule.diasAtendimento.length < (schedule.frequenciaSemanal ?? 0)
        ? [...schedule.diasAtendimento, day]
        : schedule.diasAtendimento;

    updatePoolSchedule(poolId, { diasAtendimento: selectedDays });
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>Clientes</Text>
            <Text style={styles.title}>Editar cliente</Text>
            <Text selectable style={styles.subtitle}>
              Atualize os dados cadastrais, da piscina e da cobrança mensal.
            </Text>
          </View>

          <PrimaryButton
            onPress={onBack}
            style={styles.backButton}
            title="Voltar"
            variant="danger"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.groupTitle}>Agenda de atendimento</Text>
          <Text selectable style={styles.helperText}>
            Configure cada piscina separadamente. O nome e o histórico da piscina serão preservados.
          </Text>
          {pools.length > 0 ? pools.map((pool) => {
            const schedule = poolSchedules[pool.id];

            return (
              <View key={pool.id} style={styles.scheduleCard}>
                <Text selectable style={styles.poolScheduleTitle}>{pool.nome}</Text>
                <Text style={styles.label}>Plano de atendimento</Text>
                <View style={styles.optionGrid}>
                  {planOptions.map((option) => (
                    <PlanOption
                      key={option}
                      label={planoAtendimentoLabels[option]}
                      onPress={() => handlePoolPlanChange(pool.id, option)}
                      selected={schedule.planoAtendimento === option}
                    />
                  ))}
                </View>

                {schedule.planoAtendimento !== "avulso" ? (
                  <>
                    <Text style={styles.label}>Frequência semanal</Text>
                    <View style={styles.optionGrid}>
                      {frequencyOptions.map((frequency) => (
                        <PlanOption
                          key={frequency}
                          label={frequenciaSemanalLabels[frequency]}
                          onPress={() => handlePoolFrequencyChange(pool.id, frequency)}
                          selected={schedule.frequenciaSemanal === frequency}
                        />
                      ))}
                    </View>

                    <Text style={styles.label}>Dias de atendimento</Text>
                    <View style={styles.dayGrid}>
                      {weekDayOptions.map((day) => (
                        <PlanOption
                          key={day}
                          label={weekDayLabels[day]}
                          onPress={() => togglePoolWeekDay(pool.id, day)}
                          selected={schedule.diasAtendimento.includes(day)}
                        />
                      ))}
                    </View>
                  </>
                ) : null}

                <Text style={styles.label}>Responsável padrão</Text>
                <View style={styles.optionGrid}>
                  <PlanOption
                    label="Sem responsável"
                    onPress={() => updatePoolSchedule(pool.id, { funcionarioId: null })}
                    selected={!schedule.funcionarioId}
                  />
                  {employees.map((employee) => (
                    <PlanOption
                      key={employee.id}
                      label={employee.name}
                      onPress={() => updatePoolSchedule(pool.id, { funcionarioId: employee.id })}
                      selected={schedule.funcionarioId === employee.id}
                    />
                  ))}
                </View>
              </View>
            );
          }) : (
            <Text selectable style={styles.helperText}>Este cliente não possui piscina vinculada.</Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.groupTitle}>Dados do cliente</Text>
          <FormField label="Nome" onChangeText={setName} placeholder="Nome" value={name} />
          <FormField
            keyboardType="phone-pad"
            label="Telefone"
            onChangeText={setPhone}
            placeholder="Telefone"
            value={phone}
          />
          <FormField
            autoCapitalize="none"
            keyboardType="email-address"
            label="E-mail"
            onChangeText={setEmail}
            placeholder="cliente@email.com"
            value={email}
          />
          <FormField
            label="Bairro"
            onChangeText={setNeighborhood}
            placeholder="Bairro"
            value={neighborhood}
          />
          <FormField
            label="Endereco"
            onChangeText={setAddress}
            placeholder="Endereco"
            value={address}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Observacoes do cliente</Text>
            <TextInput
              multiline
              onChangeText={setNotes}
              placeholder="Observacoes do cliente"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.textArea]}
              textAlignVertical="top"
              value={notes}
            />
          </View>
        </View>

        {error ? (
          <Text selectable style={styles.error}>
            {error}
          </Text>
        ) : null}

        <PrimaryButton loading={saving} onPress={handleSave} title="Salvar alterações" variant="success" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FormFieldProps = {
  label: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  keyboardType?: "default" | "phone-pad" | "decimal-pad" | "number-pad" | "email-address";
};

function FormField({
  autoCapitalize,
  label,
  onChangeText,
  placeholder,
  value,
  keyboardType = "default",
}: FormFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

type PlanOptionProps = {
  label: string;
  onPress: () => void;
  selected: boolean;
};

function PlanOption({ label, onPress, selected }: PlanOptionProps) {
  return (
    <Pressable
      accessibilityLabel={`Plano ${label}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionSelected,
        pressed && styles.optionPressed,
      ]}
    >
      <View style={[styles.radioControl, selected && styles.radioControlSelected]} />
      <Text style={styles.optionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignSelf: "flex-start",
    height: 44,
    paddingHorizontal: 18,
    width: 118,
  },
  card: {
    backgroundColor: colors.card,
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 8,
    borderWidth: 1,
    gap: 16,
    padding: 18,
  },
  content: {
    gap: 18,
    padding: 20,
    paddingTop: 28,
  },
  dayGrid: {
    gap: 10,
  },
  error: {
    backgroundColor: "rgba(231, 76, 60, 0.18)",
    borderColor: "rgba(231, 76, 60, 0.44)",
    borderRadius: 8,
    borderWidth: 1,
    color: colors.white,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 20,
    padding: 14,
  },
  eyebrow: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  field: {
    gap: 8,
  },
  header: {
    alignItems: "flex-start",
    gap: 18,
  },
  headerText: {
    gap: 8,
  },
  groupTitle: {
    color: colors.white,
    fontSize: 18,
    fontWeight: "900",
  },
  helperText: {
    color: colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  input: {
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.white,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  label: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "800",
  },
  option: {
    alignItems: "center",
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderCurve: "continuous",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optionGrid: {
    gap: 10,
  },
  optionPressed: {
    opacity: 0.86,
  },
  optionSelected: {
    backgroundColor: "rgba(45, 125, 255, 0.18)",
    borderColor: colors.primaryLight,
  },
  optionText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "900",
  },
  photoButton: {
    height: 50,
  },
  poolScheduleTitle: {
    color: colors.primaryLight,
    fontSize: 18,
    fontWeight: "900",
  },
  root: {
    backgroundColor: colors.background,
    flex: 1,
  },
  scheduleCard: {
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 14,
    padding: 14,
  },
  radioControl: {
    borderColor: colors.muted,
    borderRadius: 999,
    borderWidth: 2,
    height: 18,
    width: 18,
  },
  radioControlSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primaryLight,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 16,
    lineHeight: 23,
  },
  textArea: {
    minHeight: 112,
  },
  title: {
    color: colors.white,
    fontSize: 31,
    fontWeight: "900",
    lineHeight: 37,
  },
});
