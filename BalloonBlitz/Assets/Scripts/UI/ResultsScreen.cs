using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace BalloonBlitz
{
    public sealed class ResultsScreen : MonoBehaviour
    {
        public void Build(UiFactory ui, Transform parent, List<Racer> order, int place, RaceReward reward, Racer player, float time, Action replay, Action menu)
        {
            UiTheme t = ui.Theme;
            RectTransform root = ui.Canvas(parent, "Results Canvas", 30);
            Image shade = ui.Image(root.parent, "Shade", null, new Color(0.05f, 0.08f, 0.3f, 0.45f), UiFactory.Centre, Vector2.zero, Vector2.zero);
            UiFactory.Stretch(shade.rectTransform);
            shade.transform.SetAsFirstSibling();

            Color medal = place == 1 ? t.Yellow : place == 2 ? new Color(0.85f, 0.9f, 1f) : place == 3 ? t.Orange : t.Cyan;
            RectTransform title = ui.Text(root, place == 1 ? "YOU WIN!" : HudController.Ordinal(place) + " PLACE", 130, medal, TextAnchor.MiddleCenter, UiFactory.Top, new Vector2(0, -26), new Vector2(1400, 160), 6f).rectTransform;

            Image board = ui.Panel(root, "Standings", new Color(t.Navy.r, t.Navy.g, t.Navy.b, 0.93f), UiFactory.Centre, new Vector2(-345, -20), new Vector2(720, 610));
            ui.Text(board.transform, "STANDINGS", 48, t.Cyan, TextAnchor.MiddleCenter, UiFactory.Top, new Vector2(0, -18), new Vector2(600, 60));
            for (int i = 0; i < order.Count; i++)
            {
                Racer racer = order[i];
                Image row = ui.Panel(board.transform, racer.DisplayName, racer.IsPlayer ? t.Blue : new Color(1, 1, 1, 0.1f), UiFactory.Top, new Vector2(0, -92 - i * 98), new Vector2(664, 88));
                ui.Text(row.transform, (i + 1).ToString(), 56, i == 0 ? t.Yellow : Color.white, TextAnchor.MiddleCenter, UiFactory.Left, new Vector2(12, 0), new Vector2(70, 80));
                ui.Image(row.transform, "Colour", t.Circle, racer.Color, UiFactory.Left, new Vector2(92, 0), new Vector2(50, 50));
                ui.Text(row.transform, racer.DisplayName.ToUpperInvariant(), 42, Color.white, TextAnchor.MiddleLeft, UiFactory.Left, new Vector2(160, 0), new Vector2(230, 70), 2.5f);
                ui.Image(row.transform, "Pops", t.IconBalloon, t.Pink, UiFactory.Right, new Vector2(-196, 0), new Vector2(42, 48));
                ui.Text(row.transform, racer.Stats.Pops.ToString(), 38, Color.white, TextAnchor.MiddleLeft, UiFactory.Right, new Vector2(-126, 0), new Vector2(60, 60), 2f);
                ui.Image(row.transform, "Hijacks", t.IconHammer, t.Yellow, UiFactory.Right, new Vector2(-72, 0), new Vector2(46, 46));
                ui.Text(row.transform, racer.Stats.Hijacks.ToString(), 38, Color.white, TextAnchor.MiddleLeft, UiFactory.Right, new Vector2(-6, 0), new Vector2(60, 60), 2f);
            }

            Image card = ui.Panel(root, "Rewards", new Color(t.Navy.r, t.Navy.g, t.Navy.b, 0.93f), UiFactory.Centre, new Vector2(385, -20), new Vector2(640, 610));
            ui.Text(card.transform, "REWARDS", 48, t.Cyan, TextAnchor.MiddleCenter, UiFactory.Top, new Vector2(0, -18), new Vector2(500, 60));
            Line(ui, card.transform, 0, "Finish", "+" + reward.Place, t.Yellow);
            Line(ui, card.transform, 1, $"Balloons popped x{player.Stats.Pops}", "+" + reward.Pops, t.Yellow);
            Line(ui, card.transform, 2, $"Hijacks x{player.Stats.Hijacks}", "+" + reward.Hijacks, t.Yellow);
            Line(ui, card.transform, 3, "Race time", $"{(int)time / 60}:{time % 60f:00.0}", Color.white);
            Line(ui, card.transform, 4, "Top speed", $"{player.Stats.TopSpeed * 7.2f:0} km/h", Color.white);
            Line(ui, card.transform, 5, "Times ejected", player.Stats.Ejections.ToString(), Color.white);
            Image total = ui.Panel(card.transform, "Total", t.Orange, UiFactory.Bottom, new Vector2(0, 26), new Vector2(560, 104));
            ui.Image(total.transform, "Coin", t.IconCoin, t.Yellow, UiFactory.Left, new Vector2(28, 0), new Vector2(74, 74));
            Text amount = ui.Text(total.transform, "0", 66, Color.white, TextAnchor.MiddleRight, UiFactory.Right, new Vector2(-34, 3), new Vector2(360, 90), 3.5f);

            ui.Button(root, "REPLAY", t.Green, UiFactory.Bottom, new Vector2(220, 40), new Vector2(400, 126), replay, 58);
            ui.Button(root, "MAIN MENU", t.Blue, UiFactory.Bottom, new Vector2(-220, 40), new Vector2(400, 126), menu, 50, null, true);
            StartCoroutine(Reveal(title, amount, reward.Total));
        }

        private static void Line(UiFactory ui, Transform card, int index, string label, string value, Color color)
        {
            float y = -92 - index * 62;
            ui.Text(card, label, 35, Color.white, TextAnchor.MiddleLeft, UiFactory.TopLeft, new Vector2(42, y), new Vector2(380, 56), 2f);
            ui.Text(card, value, 38, color, TextAnchor.MiddleRight, UiFactory.TopRight, new Vector2(-42, y), new Vector2(220, 56), 2f);
        }

        private static IEnumerator Reveal(RectTransform title, Text amount, int total)
        {
            for (float t = 0f; t < 1f; t += Time.unscaledDeltaTime * 1.1f)
            {
                title.localScale = Vector3.one * (1f + 0.6f * Mathf.Exp(-t * 9f));
                amount.text = Mathf.RoundToInt(total * Mathf.SmoothStep(0f, 1f, t)).ToString();
                yield return null;
            }
            title.localScale = Vector3.one;
            amount.text = total.ToString();
        }
    }
}
