import { Textarea } from "@/components/ui/textarea";
import {
  type Answer,
  type Answers,
  hasOptions,
  MAX_ANSWER_LENGTH,
  optionLetter,
} from "@/lib/question-answers";
import type { AssignmentQuestionSummary } from "@/lib/schemas";

/**
 * The questions as the student sees them. Without `answers` they can only be
 * read, for assignments that are handed in as a file.
 */
export function QuestionList({
  questions,
  answers,
  onAnswer,
}: {
  questions: AssignmentQuestionSummary[];
  answers?: Answers;
  onAnswer: (questionId: string, answer: Answer) => void;
}) {
  return (
    <ol className="questions">
      {questions.map((question, index) => {
        const ask = (
          <>
            <span>{index + 1}.</span>
            <b>{question.text}</b>
            <em>{question.points} poin</em>
          </>
        );
        const answer = answers?.[question.id];

        if (!answers) {
          return (
            <li key={question.id}>
              <p className="ask">{ask}</p>
              {hasOptions(question) && (
                <ul className="choices">
                  {question.options.map((option, choice) => (
                    <li key={choice}>
                      {optionLetter(choice)}. {option}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        }

        if (!hasOptions(question)) {
          const id = `question-${question.id}`;
          return (
            <li key={question.id}>
              <label htmlFor={id} className="ask">
                {ask}
              </label>
              <Textarea
                id={id}
                rows={5}
                maxLength={MAX_ANSWER_LENGTH}
                value={typeof answer === "string" ? answer : ""}
                placeholder="Tulis jawaban di sini"
                onChange={(event) => onAnswer(question.id, event.target.value)}
              />
            </li>
          );
        }

        const picked = Array.isArray(answer) ? answer : [];
        return (
          <li key={question.id}>
            <fieldset>
              <legend className="ask">{ask}</legend>
              {question.multiple && (
                <p className="hint">Boleh pilih lebih dari satu.</p>
              )}
              <div className="options">
                {question.options.map((option, choice) => (
                  <label key={choice}>
                    <input
                      type={question.multiple ? "checkbox" : "radio"}
                      name={`question-${question.id}`}
                      checked={picked.includes(choice)}
                      onChange={() =>
                        onAnswer(
                          question.id,
                          !question.multiple
                            ? [choice]
                            : picked.includes(choice)
                              ? picked.filter((item) => item !== choice)
                              : [...picked, choice],
                        )
                      }
                    />
                    <span>
                      {optionLetter(choice)}. {option}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        );
      })}
    </ol>
  );
}
