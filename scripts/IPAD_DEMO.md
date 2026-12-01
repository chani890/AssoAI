# 아이패드 시연 서버 관리

프로젝트 폴더에서 실행합니다.

```sh
python3 scripts/ipad-demo.py start
python3 scripts/ipad-demo.py status
python3 scripts/ipad-demo.py stop
```

`start`는 현재 로그인 세션의 macOS launchd에 백엔드, Expo, 잠자기 방지 작업을 등록합니다. 채팅 실행 세션과 독립적으로 동작하며, 프로세스가 종료되면 launchd가 자동으로 재실행합니다. 재시작 빈도는 약 10초로 제한됩니다. 실행 중인 작업에 start를 다시 실행해도 중복 등록하지 않습니다.

`stop`은 세 작업을 모두 해제합니다. macOS의 영구 전원 설정과 로그인 항목은 변경하지 않습니다. 로그아웃·재부팅 뒤에는 start를 다시 실행해야 합니다.

실행 환경은 기존 SDK 58 시연 복사본 `/private/tmp/assoai-ipad-runtime`과 `/private/tmp/assoai-ipad-api`를 사용합니다. 임시 폴더가 정리되면 실행 환경을 다시 준비해야 합니다. 앱 소스와 패키지는 이 관리 스크립트가 수정하지 않습니다.

현재 Wi-Fi(en0)의 IPv4 주소를 Expo 시작 시 확인하여 앱과 AI API 주소로 사용합니다. 아이패드와 맥을 같은 Wi-Fi에 연결하고, 시연 중에는 맥 덮개를 열어 두세요. Wi-Fi가 바뀌면 stop 후 start를 실행하고 새 주소로 접속합니다.

잠자기 방지는 `caffeinate -i -s`로 시스템 유휴 잠자기를 막습니다. 화면은 꺼질 수 있습니다. 덮개 닫기·수동 잠자기·종료를 막는 설정은 아닙니다.

작업 및 로그 위치: `/private/tmp/assoai-ipad-demo`. `launchd`의 KeepAlive는 프로세스 종료를 감지합니다. 프로세스가 살아 있는 상태의 응답 정지나 Wi-Fi 장애까지 자동 복구하는 감시 기능은 포함하지 않습니다.
