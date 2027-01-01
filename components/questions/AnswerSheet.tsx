import {
  type Answers,
  hasOptions,
  isCorrect,
  optionLetter,
} from "@/lib/question-answers";
import type { AssignmentQuestionSummary } from "@/lib/schemas";

/** The questions with one student's answers, for the teacher who marks them. */
export function AnswerSheet({
  questions,
  answers,
}: {
  questions: AssignmentQuestionSummary[];
  answers: Answers;
}) {
  const isAnswered = Object.keys(answers).length > 0;
  const choice = questions.filter(
    (question) => hasOptions(question) && question.correctAnswers.length > 0,
  );
  const right = choice.filter((question) =>
    isCorrect(answers[question.id], question.correctAnswers),
  );
  const points = (items: AssignmentQuestionSummary[]) =>
    items.reduce((sum, item) => sum + item.points, 0);

  return (
    <>
      <ol className="questions">
        {questions.map((question, index) => {
          const answer = answers[question.id];
          const name = (picks: number[]) =>
            picks
              .map((pick) => `${optionLetter(pick)}. ${question.options[pick] ?? ""}`)
              .join("; ");
          const key = question.correctAnswers;
          const good = isCorrect(answer, key);
          return (
            <li key={question.id}>
              <p className="ask">
                <span>{index + 1}.</span>
                <b>{question.text}</b>
                <em>{question.points} poin</em>
              </p>
              {isAnswered && (
                <p className="given">
                  {answer === undefined
                    ? "Tidak dijawab"
                    : Array.isArray(answer)
                      ? name(answer)
                      : answer}
                  {hasOptions(question) && key.length > 0 && answer !== undefined && (
                    <>
                      {", "}
                      <span className={good ? "right" : "wrong"}>
                        {good ? "benar" : "salah"}
                      </span>
                    </>
                  )}
                </p>
              )}
              {hasOptions(question) && key.length > 0 && !good && (
                <p className="hint">Kunci: {name(key)}</p>
              )}
              {question.rubric && <p className="hint">Rubrik: {question.rubric}</p>}
            </li>
          );
        })}
      </ol>
      {isAnswered && choice.length > 0 && (
        <p className="sum">
          Pilihan ganda: {right.length} dari {choice.length} benar
          {choice.length === questions.length &&
            points(choice) > 0 &&
            `, setara nilai ${Math.round((points(right) / points(choice)) * 100)}`}
          .
        </p>
      )}
    </>
  );
}
