package app.motionframe.studio;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(DeviceMemoryPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
