import { NonCriticalError, UserCancelError } from "@sergei-dyshel/typescript/error";
import { omitUndefinedValues } from "@sergei-dyshel/typescript/object";
import { isTTY } from "./common";

import type { ConfirmOptions } from "@clack/prompts";
import { listenOnSignals, OnTerminate } from "../process";
import { Clack } from "./clack";
import { Inquirer } from "./inquirer";

/** 3rd-party library to use for prompts */
export enum Library {
  /** See {@link Inquirer} */
  INQUIRER = "inquirer",

  /** See {@link Clack} */
  CLACK = "clack",
}

const DEFAULT_LIBRARY = Library.CLACK;

/**
 * Thrown by interactive prompts when signal is received or user cancels.
 */
export class PromptCancelError extends UserCancelError {}

/**
 * Thrown when not running in TTY.
 */
export class NoTTYError extends NonCriticalError {}

/**
 * Confirm a yes/no question.
 *
 * Throws {@link PromptCancelError} when the user presses Ctrl-C (or Esc, for Clack) at the question
 * or the process receives a signal while it is open. {@link OnTerminate} is disabled meanwhile, so
 * the signal cancels the question instead of terminating the process. Without a terminal (see
 * {@link isTTY}) nobody is asked: the answer is `whenNoTTY` or, without it, {@link NoTTYError} is
 * thrown.
 */
export async function confirm(
  /** Question to ask the user */
  message: string,
  options?: {
    /**
     * Label for the "yes" option.
     *
     * Inquirer shows only first letter.
     */
    yes?: string;

    /**
     * Label for the "no" option.
     *
     * Inquirer shows only first letter.
     */
    no?: string;

    /**
     * Value to use (yes/no) when user just presses Enter.
     *
     * The default is "no". For Clack it will be the initial selected value.
     */
    default?: boolean;

    /**
     * Value to use when not running in TTY.
     *
     * If undefined, throw {@link NoTTYError}
     */
    whenNoTTY?: boolean | undefined;

    /** Clack/Inquirer */
    library?: Library;

    /** Clack-specific options */
    clack?: Pick<ConfirmOptions, "vertical">;
  },
): Promise<boolean> {
  const default_ = options?.default ?? false;
  return runPrompt(message, options, {
    clack: (signal) =>
      Clack.confirm({
        message,
        active: options?.yes,
        inactive: options?.no,
        initialValue: default_,
        vertical: options?.clack?.vertical,
        signal,
      }),
    inquirer: (signal) =>
      Inquirer.confirm(
        {
          message,
          default: default_,
          // an undefined keyword would override the built-in label instead of keeping it
          theme: { keywords: omitUndefinedValues({ yes: options?.yes, no: options?.no }) },
        },
        { signal },
      ),
  });
}

/**
 * Let the user select one of the choices from a list.
 *
 * Offers only what both libraries support, see
 * https://bomb.sh/docs/clack/packages/prompts/#selection for Clack and
 * https://github.com/SBoudrias/Inquirer.js/tree/main/packages/select for Inquirer. Cancellation and
 * the behavior without a terminal are the same as for {@link confirm}.
 *
 * With Inquirer, Esc does not cancel the prompt but highlights the first choice: Inquirer handles
 * the key as type-to-search input, and the empty search text matches every choice. Upstream
 * suggests cancelling on Esc in user code instead, see
 * https://github.com/SBoudrias/Inquirer.js/issues/454.
 */
export async function select<const T>(
  /** Question to ask the user */
  message: string,
  choices: readonly {
    /** Value returned when the choice is selected. */
    value: T;

    /** Text shown for the choice, the value converted to a string by default. */
    label?: string;

    /** Extra text shown while the choice is highlighted. */
    hint?: string;

    /** Whether the choice is shown but cannot be selected. */
    disabled?: boolean;
  }[],
  options?: {
    /** Value of the choice highlighted initially, the first one that is not disabled by default. */
    default?: NoInfer<T>;

    /** Number of choices shown at once, the list scrolls through the rest. */
    pageSize?: number;

    /**
     * Value to use when not running in TTY.
     *
     * If undefined, throw {@link NoTTYError}
     */
    whenNoTTY?: NoInfer<T>;

    /** Clack/Inquirer */
    library?: Library;
  },
): Promise<T> {
  /**
   * Option of {@link Clack.select} for a value of a generic type.
   *
   * The compiler cannot check an object against `Clack.Option<T>`, which is conditional on `T`, so
   * this is its form for values that are not primitives, with `T` as the value. It fits both forms
   * once the label is set, which makes the cast to `Clack.Option<T>` safe.
   */
  type ClackOption = Omit<Clack.Option<object>, "value"> & { value: T };

  /** Choice of {@link Inquirer.select}, whose type the library does not export. */
  type InquirerChoice = Parameters<typeof Inquirer.select<T>>[0]["choices"][number];

  return runPrompt(message, options, {
    clack: (signal) =>
      Clack.select<T>({
        message,
        options: choices.map(
          ({ value, label, hint, disabled }) =>
            ({ value, label: label ?? String(value), hint, disabled }) satisfies ClackOption,
        ) as Clack.Option<T>[],
        initialValue: options?.default,
        maxItems: options?.pageSize,
        signal,
      }),
    inquirer: (signal) =>
      Inquirer.select(
        {
          message,
          choices: choices.map(
            ({ value, label, hint, disabled }) =>
              ({ value, name: label, description: hint, disabled }) satisfies InquirerChoice,
          ),
          default: options?.default,
          pageSize: options?.pageSize,
        },
        { signal },
      ),
  });
}

// PRIVATE

/**
 * Ask with the selected library, with the cancellation semantics shared by all prompts.
 *
 * The signal passed to the prompt is aborted by a signal that the process receives while the prompt
 * is open, see {@link confirm}.
 */
async function runPrompt<T>(
  message: string,
  options: { library?: Library; whenNoTTY?: T } | undefined,
  ask: {
    clack: (signal: AbortSignal) => Promise<T | typeof Clack.CANCEL_SYMBOL>;
    inquirer: (signal: AbortSignal) => Promise<T>;
  },
): Promise<T> {
  if (!isTTY()) {
    if (options?.whenNoTTY !== undefined) return options.whenNoTTY;
    throw new NoTTYError(`Cannot prompt without a terminal: ${message}`);
  }

  const controller = new AbortController();
  const cancelError = () =>
    new PromptCancelError(
      controller.signal.aborted
        ? `Prompt cancelled by ${String(controller.signal.reason)}: ${message}`
        : `Prompt cancelled: ${message}`,
    );
  // replaces the OnTerminate handler, which would terminate the process, while the prompt is open
  using _onTerminateDisabled = OnTerminate.disable();
  using _signalListener = listenOnSignals(OnTerminate.SIGNALS, (signal) =>
    controller.abort(signal),
  );

  if ((options?.library ?? DEFAULT_LIBRARY) === Library.CLACK) {
    const answer = await ask.clack(controller.signal);
    if (Clack.isCancel(answer)) throw cancelError();
    return answer;
  }
  try {
    return await ask.inquirer(controller.signal);
  } catch (err) {
    /**
     * Inquirer rejects with ExitPromptError on Ctrl-C and with AbortPromptError on an aborted
     * signal. Their classes live in `@inquirer/core`, which `@inquirer/prompts` does not re-export,
     * so they are matched by name.
     */
    if (err instanceof Error && ["ExitPromptError", "AbortPromptError"].includes(err.name))
      throw cancelError();
    throw err;
  }
}
