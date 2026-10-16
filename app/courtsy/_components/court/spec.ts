/**
 * The three courts Courtsy logs, to regulation, in metres, and the figures
 * the match and the split are drawn with.
 *
 * Sources (checked 2026-10-15, against the documents themselves):
 *   BWF Statutes, Section 4.1, Laws of Badminton (v5.0, in force 26/04/2025),
 *     Law 1 and Diagram A: court 13.400 x 6.100 m, lines 40 mm wide and part
 *     of the area they define; per half, from the back: back boundary line,
 *     720 mm, doubles long service line, 3.880 m, short service line, 1.980 m
 *     to the net; across: 40 + 420 + 40 + 2.530 + 40 + 2.530 + 40 + 420 + 40
 *     mm (singles 5.18 m, alleys 0.46 m); diagonal 14.723 m; posts 1.55 m,
 *     on the doubles side lines; net 760 mm deep, its top 1.524 m at the
 *     centre and 1.55 m over the doubles side lines. Law 7: 21 points, two
 *     clear from 20-all, so 21-20 is not a final score and 21-15 is. Law
 *     10.1.1: in singles, the server whose score is even serves from the
 *     right service court; Law 9.1.3: to the diagonally opposite one.
 *   ITF Rules of Tennis 2026, Rule 1: 23.77 x 8.23 m (singles), 10.97 m wide
 *     for doubles; all measurements to the outside of the lines; net 0.914 m
 *     at the centre (held down by a strap), cord 1.07 m at the posts, post
 *     centres 0.914 m outside the doubles court; servicelines 6.40 m from the
 *     net, drawn between the singles sidelines; centre serviceline halfway
 *     between them; a centre mark 10 cm long inside each baseline; centre
 *     serviceline and centre mark 5 cm wide, other lines 2.5-5 cm.
 *   ITF Rules of Tennis 2026, Appendix X, "Suggestions on how to mark out a
 *     court": first the net, a straight line 12.80 m long; from its centre X
 *     mark a, b at 4.11 m (the inner sidelines), A, B at 5.48 m (the outer
 *     sidelines) and N, N at 6.40 m (the net posts). Peg two tapes at A and
 *     B; on one take 16.18 m (the diagonal of the half-court), on the other
 *     11.89 m (the sideline), and pull both taut: they meet at C, a corner.
 *     Reverse them for D. Check CD, the baseline, at 10.97 m. Identical
 *     procedure the other side of the net completes the court.
 *   The diagonals are each body's own check that a court is square: BWF
 *     Diagram A, "Diagonal length of full court = 14.723m"; World Squash 4.01,
 *     "Diagonals: 11665mm".
 *   World Squash, Specifications for Squash Courts, Appendix 1 (singles):
 *     9750 x 6400 mm between playing surfaces, diagonal 11665 mm; lower edge
 *     of the front wall line 4570 mm, of the service line 1780 mm, of the
 *     back wall line 2130 mm; top of the tin 480 mm; nearest edge of the short
 *     line 4260 mm from the back wall; service boxes 1600 mm inside; lines and
 *     the upper section of the tin 50 mm; the side wall line joins the ends
 *     of the front and back wall lines; the half court line runs from the
 *     back wall to the short line (5.05).
 *   The match: 21-15 is a badminton singles result in Courtsy's own capture,
 *     public/apps/courtsy/screen-1.png (third row). Scores go in per team,
 *     "Team 1" and "Team 2", as AddMatchView.swift labels them, through a
 *     score circle that reads "—" until it is set.
 *   The split: "Court Fee · CAD 128.00" is in the capture's expense list,
 *     public/apps/courtsy/screen-3.png, marked SETTLED. EqualSplitStrategy
 *     (CalculateSplitUseCase.swift) divides it between the players: 64.00
 *     each for a singles match. "All clear · Settled up" is the home screen's
 *     balance card (screen-1). The four split types are the page's own
 *     "Equal · Shares · % · Custom".
 *
 * Drawing convention: x runs the length of the court, z its width, y is up;
 * the origin is the centre of the court, on the floor. Lines are drawn on
 * their centre lines; dimensions are measured where each body measures them.
 */

/* ─── Badminton (BWF) ─── */
export const BAD = {
  L: 13.4,
  W: 6.1,
  singlesW: 5.18,
  line: 0.04,
  /** Net to the short service line's near edge. */
  ssl: 1.98,
  /** Back boundary line's outer edge to the doubles long service line's outer edge. */
  lsl: 0.76,
  postH: 1.55,
  netCentre: 1.524,
  netDepth: 0.76,
  diagonal: 14.723,
} as const;

/* ─── Tennis (ITF) ─── */
export const TEN = {
  L: 23.77,
  W: 10.97,
  singlesW: 8.23,
  line: 0.05,
  service: 6.4,
  centreMark: 0.1,
  postOut: 0.914,
  postH: 1.07,
  netCentre: 0.914,
  /** Appendix X: the net line, post to post, and the two tapes. */
  netLine: 12.8,
  tapeDiag: 16.18,
  tapeSide: 11.89,
} as const;

/* ─── Squash (World Squash, singles) ─── */
export const SQ = {
  L: 9.75,
  W: 6.4,
  line: 0.05,
  frontLine: 4.57,
  serviceLine: 1.78,
  tin: 0.48,
  backLine: 2.13,
  /** Back wall to the short line's nearest edge. */
  short: 4.26,
  box: 1.6,
  diagonal: 11.665,
} as const;

/** Squash's front wall sits at -x (the far end from the scene's camera). */
export const SQ_FRONT = -SQ.L / 2;
export const SQ_BACK = SQ.L / 2;

/* ─── The match and the split ─── */
export const SCORE = { team1: 21, team2: 15 } as const;
export const FEE = { label: "COURT FEE", currency: "CAD", total: 128, each: 64 } as const;
export const SPLITS = ["EQUAL", "SHARES", "%", "CUSTOM"] as const;

/** Areas, for the comparison the scale makes visible. */
export const AREA = {
  bad: BAD.L * BAD.W,
  ten: TEN.L * TEN.W,
  sq: SQ.L * SQ.W,
} as const;
