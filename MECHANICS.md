# Financial behavior sheet

This project is a finance website, not a game. The generic move/act/hud verification adapter maps to navigation, recording a balanced transaction, and displaying totals. It uses isolated synthetic data and does not replace authenticated server verification.

| Rule                              | Value                                    | Source                                             |
| --------------------------------- | ---------------------------------------- | -------------------------------------------------- |
| Supported currency decimal places | 2                                        | Supplied M1–M3 money contract, EGP/USD/SAR/AED/EUR |
| Entry sum for one movement        | 0 minor units                            | Supplied balanced-ledger invariant                 |
| Sanity cash balance               | 135000 minor units                       | Supplied acceptance fixture                        |
| Sanity card debt                  | 1000 minor units                         | Supplied acceptance fixture                        |
| Sanity net expenses               | 16000 minor units                        | Supplied acceptance fixture                        |
| Sanity net flow                   | 34000 minor units                        | Supplied acceptance fixture                        |
| Monthly date that is absent       | Last day; resume original day next month | Supplied REC-01                                    |
| Automatic posting default         | false                                    | Supplied REC-01                                    |
| Primary add shortcut              | N                                        | Implementation choice, not a source benchmark      |

There are no movement speeds, weapons, scoring, respawn or computer players to reproduce.
