# 奔跑吧，角色

NovaLink Lumen Next 的独立插件：让主页上那个方块小人一直跑起来。

- 手脚交替摆动（右臂跟左腿同相，跑起来才顺）
- 身体前倾、每步轻微起伏，头部跟着点头
- 地上的影子随步子一收一放
- 设置 → 外观里有一张「让角色一直奔跑」卡：一个开关，三档快慢（慢跑 / 正常 / 冲刺）
- 关掉开关立刻回到原来的站姿，不留下任何痕迹
- 系统开了「减少动态效果」时自动不动画

## 安装

启动器 → 插件 → 插件商店，搜「奔跑吧，角色」，点安装。

或者手动放：把 `plugin.toml`、`index.js`、`ui.css` 三个文件拷到

```
%APPDATA%\com.novalink.lumennext\plugins\eric8844.runner\
```

然后在插件页点「重新扫描」。

## 怎么实现的

插件只用两个扩展点：

| 扩展点 | 用途 |
| --- | --- |
| `ui.mount` · `settings.afterLook` | 在设置页「外观」分区末尾加一张卡 |
| 钩子 `app.startup` / `app.routeChanged` | 启动和切页之后，把状态重新贴到人物模型上 |

动画本身全部写在 `ui.css` 里（插件样式是全局注入的），作用在 `.avatar-stage[data-nl-runner="on"]` 下的 `.part-legR` / `.part-legL` / `.part-armR` / `.part-armL` / `.part-body` / `.part-head` 与 `.avatar-floor`。
`index.js` 只做三件事：读本地设置、给人物模型打 `data-nl-runner` 与 `--nl-runner-step`、画那张设置卡。

设置存在 `localStorage["nl.runner"]`，形如：

```json
{ "on": true, "speed": "normal" }
```

## 调快慢 / 改幅度

- 三档时长在 `index.js` 的 `STEP` 里：`slow 0.86s`、`normal 0.62s`、`fast 0.42s`
- 摆动角度与起伏在 `ui.css` 的 `@keyframes nlRunnerLeg / nlRunnerArm / nlRunnerBody / nlRunnerHead / nlRunnerFloor`

改完 `ui.css` 或 `index.js`，拷回插件目录并在插件页点「重新扫描」即可，不需要重编启动器。
