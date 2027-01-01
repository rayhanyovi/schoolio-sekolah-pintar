import { format } from "date-fns";
import { id as indonesian } from "date-fns/locale";
import { COMPONENTS, COMPONENT_LABEL } from "@/lib/grading";
import type { ReportCardStudent } from "@/lib/schemas";

export const score = (value: number | null) =>
  value === null
    ? "-"
    : value.toLocaleString("id-ID", { maximumFractionDigits: 1 });

/** One student's report card, on screen and on paper. */
export function ReportCard({
  card,
  schoolName,
  className,
  semester,
  homeroomTeacher,
  publishedAt,
}: {
  card: ReportCardStudent;
  schoolName: string;
  className: string;
  semester: string;
  homeroomTeacher: string | null;
  /** Null while it is only a draft. */
  publishedAt: Date | null;
}) {
  return (
    <article className="report-card">
      <header>
        <div>
          <p>{schoolName}</p>
          <h2>{card.studentName}</h2>
          <p>
            {className}, {semester}
          </p>
        </div>
        {card.subjects.length > 0 && (
          <p className="average">
            <b>{score(card.overallAverage)}</b>
            Rata-rata
          </p>
        )}
      </header>
      {card.subjects.length === 0 ? (
        <p>Belum ada nilai di semester ini.</p>
      ) : (
        <div
          className="scroll"
          tabIndex={0}
          role="region"
          aria-label={`Nilai ${card.studentName}`}
        >
          <table className="marks">
            <thead>
              <tr>
                <th scope="col">Mata pelajaran</th>
                {COMPONENTS.map((key) => (
                  <th key={key} scope="col">
                    {COMPONENT_LABEL[key]}
                  </th>
                ))}
                <th scope="col">Nilai akhir</th>
              </tr>
            </thead>
            <tbody>
              {card.subjects.map((subject) => (
                <tr key={subject.subjectId}>
                  <th scope="row">{subject.subjectName}</th>
                  {COMPONENTS.map((key) => (
                    <td key={key} data-label={COMPONENT_LABEL[key]}>
                      {score(subject.componentAverages[key])}
                    </td>
                  ))}
                  <td>
                    <b>{score(subject.finalGrade)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <footer>
        {card.attendance && (
          <p>
            Tidak masuk: sakit {card.attendance.sick} hari, izin{" "}
            {card.attendance.permit} hari, tanpa keterangan{" "}
            {card.attendance.absent} hari.
          </p>
        )}
        <p>
          {homeroomTeacher && `Wali kelas ${homeroomTeacher}. `}
          {publishedAt
            ? `Terbit ${format(publishedAt, "d MMMM yyyy", { locale: indonesian })}.`
            : "Belum terbit."}
        </p>
      </footer>
    </article>
  );
}
