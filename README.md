# VISION → TOUCH LAB

카메라가 본 물체를 로봇 손은 어떻게 잡을까요? 팀의 [VISION → TOUCH 연구 보고서](https://dusloop.github.io/vision-torch-report/#map)를 바탕으로 만든 한국어 Streamlit 실험실입니다.

**[웹에서 실험실 바로 열기](https://vision-touch-lab.teallapel8.chatgpt.site/)**

공개 웹앱은 Stlite로 같은 Streamlit 코드를 브라우저에서 실행합니다. 첫 접속에서는 실행 환경을 내려받는 데 시간이 조금 걸릴 수 있어요.

## 처음이라면

1. **시뮬레이터**에서 폼 블록을 고른 뒤 **잡고 들어 보기**를 누릅니다. 두 서보의 각도, 손가락 사이 거리, 최종 판정을 확인할 수 있습니다.
2. **열기**를 누르고 **물성 기반**으로 바꿔 다시 잡습니다. **두 방식 비교**를 누르면 동일한 물체와 입력을 적용한 결과를 볼 수 있습니다. 완료한 실험은 CSV로 내려받을 수 있습니다.
3. **영상 흔들림 추가**를 켜고 지수이동평균(EMA)의 α를 바꿉니다. α가 1에 가까우면 새 입력이 바로 반영됩니다. 잡기 순간 저장된 값은 조작 중에도 유지됩니다.
4. **웹캠 랩**에서 카메라를 켜고 물체를 가운데 놓습니다. 가로 40%, 세로 50%의 관심 영역이 224×224 픽셀로 바뀌고, 400ms마다 밝기·대비·경계 변화가 표시됩니다. 조명을 바꾸며 어떤 값이 변하는지 살펴보세요.

## 실행

Python 3.12에서 확인했습니다. 저장소를 내려받아 그 폴더에서 실행합니다.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m streamlit run app.py
```

Windows PowerShell에서는 두 번째 줄을 `.venv\Scripts\Activate.ps1`로 바꿉니다. 브라우저가 자동으로 열리지 않으면 터미널에 표시된 Local URL을 엽니다.

카메라는 브라우저의 권한 허용이 필요하며 HTTPS 또는 localhost에서 동작합니다. 영상은 브라우저 메모리에서 처리되며 서버 전송이나 녹화가 없습니다. **끄기**를 누르거나 웹캠 랩을 나가면 카메라가 종료됩니다.

## Streamlit Community Cloud에 별도로 배포하기

이 저장소에서 별도의 Streamlit Community Cloud 주소를 만들려면 [Streamlit Community Cloud 배포 화면](https://share.streamlit.io/)에서 아래 값을 넣고 배포합니다.

| 항목 | 값 |
| --- | --- |
| Repository | `kang-GUCCI/vision-touch-lab` |
| Branch | `main` |
| Main file path | `app.py` |

[Streamlit 공식 배포 안내](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy)

## 연구와 시뮬레이터의 범위

- 보고서는 FCN-ResNet50 기반 추론, 거칠기·경도·마찰의 −1~1 정규화 출력, 두 개의 서보, EMA와 잡기 버튼 입력 저장을 기록했습니다. 400ms는 보고서에 등장하는 추론 주기 설정값입니다.
- 고정 각도 모드는 명령 각도를 일정하게 유지하는 기록을 바탕으로 했습니다. 물성 기반 모드의 각도·속도 규칙과 가상 파지 판정은 비교 실험을 위해 추가했습니다. 표시되는 각도·간격·물성값과 판정은 모형 값입니다.
- 팀의 모델 원본과 학습 가중치가 공개된 자료에 포함되어 있지 않아, 웹캠은 물성 예측 대신 ROI의 영상 특징을 계산합니다. 이 앱의 판정은 실제 힘(N), 마찰계수, 실물 파지 성공률에 대한 측정값을 제공하지 않습니다.
- Streamlit이 화면을 제공하고, 브라우저 컴포넌트에서 그리퍼 애니메이션·신호 분석·CSV 생성이 실행됩니다. API 키와 별도의 이미지 서버가 필요하지 않습니다.
